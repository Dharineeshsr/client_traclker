const express = require("express");
const cors = require("cors");
const mysql = require("mysql2/promise");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));

const PORT = process.env.PORT || 5000;

// TiDB Cloud requires SSL connection (rejectUnauthorized: true or ssl: { minVersion: 'TLSv1.2' })
const pool = mysql.createPool({
  host: process.env.TIDB_HOST || "localhost",
  port: Number(process.env.TIDB_PORT) || 4000,
  user: process.env.TIDB_USER || "root",
  password: process.env.TIDB_PASSWORD || "",
  database: process.env.TIDB_DATABASE || "client_tracker",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  ssl: process.env.TIDB_HOST && !process.env.TIDB_HOST.includes("localhost")
    ? { minVersion: "TLSv1.2", rejectUnauthorized: true }
    : undefined
});

// Helper: sync forward to Google Sheets in background if URL configured
async function syncToGoogleSheet(payload) {
  const gUrl = process.env.GOOGLE_SCRIPT_URL;
  if (!gUrl) return;
  try {
    await fetch(gUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
  } catch (err) {
    console.error("[Sheet Sync Error]", err.message);
  }
}

// Health check
app.get("/api/health", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT 1 AS alive");
    res.json({ ok: true, database: "connected", timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 1. GET ALL PORTAL DATA (Users, Clients, Reports, Training)
app.get("/api/all", async (req, res) => {
  try {
    const [users] = await pool.query("SELECT id, role, name, username, password, department, clients FROM users");
    const [clientsRows] = await pool.query("SELECT name FROM clients ORDER BY name ASC");
    const [training] = await pool.query("SELECT id, training_type AS trainingType, duration, start_date AS startDate, end_date AS endDate, time, college_name AS collegeName, year, training, strength, created_at AS createdAt FROM training_details ORDER BY created_at DESC");

    // Fetch reports + report_clients joined
    const [reports] = await pool.query("SELECT id, faculty_id AS facultyId, DATE_FORMAT(report_date, '%Y-%m-%d') AS date, updated_at AS updatedAt FROM reports ORDER BY report_date DESC");
    const [clientItems] = await pool.query("SELECT report_id, client_name, act_y1_status, act_y1_remarks, act_y2_status, act_y2_remarks, act_y3_status, act_y3_remarks, calendar_status, calendar_remarks, grievance_status, grievance FROM report_clients");

    const reportsMap = {};
    reports.forEach((r) => {
      reportsMap[r.id] = {
        id: r.id,
        facultyId: r.facultyId,
        date: r.date,
        updatedAt: r.updatedAt,
        clients: []
      };
    });

    clientItems.forEach((c) => {
      if (reportsMap[c.report_id]) {
        reportsMap[c.report_id].clients.push({
          name: c.client_name,
          activityYears: {
            y1: { status: c.act_y1_status || "", remarks: c.act_y1_remarks || "" },
            y2: { status: c.act_y2_status || "", remarks: c.act_y2_remarks || "" },
            y3: { status: c.act_y3_status || "", remarks: c.act_y3_remarks || "" }
          },
          calendarStatus: c.calendar_status || "",
          calendarRemarks: c.calendar_remarks || "",
          grievanceStatus: c.grievance_status || "",
          grievance: c.grievance || ""
        });
      }
    });

    res.json({
      ok: true,
      users: users.map((u) => ({
        ...u,
        clients: (u.clients || "").split(",").map((s) => s.trim()).filter(Boolean)
      })),
      customClients: clientsRows.map((c) => c.name),
      reports: Object.values(reportsMap),
      trainingDetails: training
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 2. SAVE OR UPDATE REPORT (Transactional)
app.post("/api/reports", async (req, res) => {
  const { report, faculty } = req.body;
  if (!report || !report.facultyId || !report.date) {
    return res.status(400).json({ ok: false, error: "Missing report payload" });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const reportId = report.id || `r-${Date.now()}`;
    await conn.query(
      `INSERT INTO reports (id, faculty_id, report_date, updated_at)
       VALUES (?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE updated_at = NOW()`,
      [reportId, report.facultyId, report.date]
    );

    // Delete existing items for this report
    await conn.query("DELETE FROM report_clients WHERE report_id = ?", [reportId]);

    // Insert updated client items
    if (Array.isArray(report.clients) && report.clients.length > 0) {
      const values = report.clients.map((c) => {
        const y1 = (c.activityYears && c.activityYears.y1) || {};
        const y2 = (c.activityYears && c.activityYears.y2) || {};
        const y3 = (c.activityYears && c.activityYears.y3) || {};
        return [
          reportId,
          c.name,
          y1.status || "",
          y1.remarks || "",
          y2.status || "",
          y2.remarks || "",
          y3.status || "",
          y3.remarks || "",
          c.calendarStatus || "",
          c.calendarRemarks || "",
          c.grievanceStatus || "",
          c.grievance || ""
        ];
      });

      await conn.query(
        `INSERT INTO report_clients (
          report_id, client_name,
          act_y1_status, act_y1_remarks,
          act_y2_status, act_y2_remarks,
          act_y3_status, act_y3_remarks,
          calendar_status, calendar_remarks,
          grievance_status, grievance
        ) VALUES ?`,
        [values]
      );
    }

    await conn.commit();

    // Parallel sync to Google Sheets
    syncToGoogleSheet({ action: "saveReport", report, faculty });

    res.json({ ok: true, reportId });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    conn.release();
  }
});

// 3. TRAINING DETAILS: ADD / UPDATE
app.post("/api/training", async (req, res) => {
  const { trainingRow } = req.body;
  if (!trainingRow || !trainingRow.collegeName) {
    return res.status(400).json({ ok: false, error: "Missing training row" });
  }

  try {
    await pool.query(
      `INSERT INTO training_details (id, training_type, duration, start_date, end_date, time, college_name, year, training, strength)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         training_type = VALUES(training_type),
         duration = VALUES(duration),
         start_date = VALUES(start_date),
         end_date = VALUES(end_date),
         time = VALUES(time),
         college_name = VALUES(college_name),
         year = VALUES(year),
         training = VALUES(training),
         strength = VALUES(strength)`,
      [
        trainingRow.id || `tr-${Date.now()}`,
        trainingRow.trainingType || "online",
        trainingRow.duration || "",
        trainingRow.startDate || "",
        trainingRow.endDate || "",
        trainingRow.time || "",
        trainingRow.collegeName || "",
        trainingRow.year || "",
        trainingRow.training || "",
        trainingRow.strength || ""
      ]
    );

    // Parallel sync to Google Sheet
    syncToGoogleSheet({ action: "saveTrainingRow", trainingRow });

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 4. TRAINING DETAILS: BULK SAVE (Excel Import)
app.post("/api/training/bulk", async (req, res) => {
  const { rows } = req.body;
  if (!Array.isArray(rows) || rows.length === 0) {
    return res.json({ ok: true, count: 0 });
  }

  try {
    const values = rows.map((r) => [
      r.id || `tr-import-${Date.now()}-${Math.random().toString(36).substr(2, 3)}`,
      r.trainingType || "online",
      r.duration || "",
      r.startDate || "",
      r.endDate || "",
      r.time || "",
      r.collegeName || "",
      r.year || "",
      r.training || "",
      r.strength || ""
    ]);

    await pool.query(
      `INSERT INTO training_details (id, training_type, duration, start_date, end_date, time, college_name, year, training, strength)
       VALUES ?
       ON DUPLICATE KEY UPDATE
         training_type = VALUES(training_type),
         duration = VALUES(duration),
         start_date = VALUES(start_date),
         end_date = VALUES(end_date),
         time = VALUES(time),
         college_name = VALUES(college_name),
         year = VALUES(year),
         training = VALUES(training),
         strength = VALUES(strength)`,
      [values]
    );

    // Parallel sync to Google Sheet
    syncToGoogleSheet({ action: "bulkSaveTrainingRows", rows });

    res.json({ ok: true, count: rows.length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 5. TRAINING DETAILS: DELETE
app.delete("/api/training/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query("DELETE FROM training_details WHERE id = ?", [id]);
    syncToGoogleSheet({ action: "deleteTrainingRow", id });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 6. CLIENTS: ADD / DELETE / RENAME
app.post("/api/clients", async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ ok: false, error: "Client name required" });
  try {
    await pool.query("INSERT IGNORE INTO clients (name) VALUES (?)", [name.trim()]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Client Tracker API running on http://localhost:${PORT}`);
});
