const { pool } = require("../config/db");
const {
  DRIVE_META_SELECT,
  ensureDefaultClientFolders,
  safeJsonParse,
  countMarkedStudents,
  createNotification,
} = require("../utils/helpers");



async function getCalendarEvents(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT id, title, description, DATE_FORMAT(event_date, '%Y-%m-%d') AS eventDate,
              start_time AS startTime, end_time AS endTime,
              repeat_days AS repeatDays, include_saturday AS includeSaturday,
              include_sunday AS includeSunday, priority, category,
              trainer_name AS trainerName, college_name AS collegeName, course_name AS courseName,
              created_by AS createdBy, created_by_role AS createdByRole,
              created_at AS createdAt, updated_at AS updatedAt
       FROM calendar_events
       ORDER BY event_date ASC, start_time ASC, created_at ASC`
    );
    const events = (rows || []).map((r) => ({
      ...r,
      repeatDays: Number(r.repeatDays) || 1,
      includeSaturday: Boolean(r.includeSaturday),
      includeSunday: Boolean(r.includeSunday),
    }));
    res.json({ ok: true, events });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postCalendarEvents(req, res) {
  try {
    const body = req.body || {};
    const id = String(body.id || `cal-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`).trim();
    const title = String(body.title || "").trim();
    const description = String(body.description || "").trim();
    const eventDate = String(body.eventDate || "").trim();
    const startTime = String(body.startTime || "").trim().slice(0, 10);
    const endTime = String(body.endTime || "").trim().slice(0, 10);
    const repeatDays = Math.max(1, Math.min(365, parseInt(body.repeatDays, 10) || 1));
    const includeSaturday = body.includeSaturday === false || body.includeSaturday === 0 ? 0 : 1;
    const includeSunday = body.includeSunday === false || body.includeSunday === 0 ? 0 : 1;
    const priority = ["low", "high"].includes(String(body.priority || "").toLowerCase())
      ? String(body.priority).toLowerCase()
      : "low";
    const category = String(body.category || "General").trim() === "Training" ? "Training" : "General";
    const trainerName = category === "Training" ? String(body.trainerName || "").trim() : "";
    const collegeName = category === "Training" ? String(body.collegeName || "").trim() : "";
    const courseName = category === "Training" ? String(body.courseName || "").trim() : "";
    const createdBy = String(body.createdBy || "").trim();
    const createdByRole = String(body.createdByRole || "").trim();

    if (!title || !eventDate) {
      return res.status(400).json({ ok: false, error: "Title and start date are required." });
    }

    await pool.query(
      `INSERT INTO calendar_events
         (id, title, description, event_date, start_time, end_time, repeat_days, include_saturday, include_sunday, priority, category, trainer_name, college_name, course_name, created_by, created_by_role)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         title = VALUES(title),
         description = VALUES(description),
         event_date = VALUES(event_date),
         start_time = VALUES(start_time),
         end_time = VALUES(end_time),
         repeat_days = VALUES(repeat_days),
         include_saturday = VALUES(include_saturday),
         include_sunday = VALUES(include_sunday),
         priority = VALUES(priority),
         category = VALUES(category),
         trainer_name = VALUES(trainer_name),
         college_name = VALUES(college_name),
         course_name = VALUES(course_name)`,
      [id, title, description, eventDate, startTime, endTime, repeatDays, includeSaturday, includeSunday, priority, category, trainerName, collegeName, courseName, createdBy, createdByRole]
    );

    res.json({
      ok: true,
      event: {
        id,
        title,
        description,
        eventDate,
        startTime,
        endTime,
        repeatDays,
        includeSaturday: Boolean(includeSaturday),
        includeSunday: Boolean(includeSunday),
        priority,
        category,
        trainerName,
        collegeName,
        courseName,
        createdBy,
        createdByRole,
      },
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function deleteCalendarEventsId(req, res) {
  try {
    const id = String(req.params.id || "").trim();
    if (!id) return res.status(400).json({ ok: false, error: "Missing event id" });
    await pool.query("DELETE FROM calendar_events WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function clearAllCalendarEvents(req, res) {
  try {
    await pool.query("DELETE FROM calendar_events");
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function getTodaySummary(req, res) {
  try {
    const rawDate = String(req.query.date || "").trim();
    const today = new Date();
    const fallbackDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : fallbackDate;

    const [
      [acgReports],
      [grievanceResolutions],
      [enteredClients],
      [collegeVisits],
      [redemptions],
    ] = await Promise.all([
      pool.query(
        `SELECT r.id AS reportId, r.faculty_id AS facultyId,
                COALESCE(u.name, u.username, r.faculty_id) AS facultyName,
                r.report_date AS reportDate, r.updated_at AS updatedAt,
                rc.client_name AS clientName,
                rc.act_y1_status AS actY1Status, rc.act_y1_remarks AS actY1Remarks,
                rc.act_y2_status AS actY2Status, rc.act_y2_remarks AS actY2Remarks,
                rc.act_y3_status AS actY3Status, rc.act_y3_remarks AS actY3Remarks,
                rc.act_y4_status AS actY4Status, rc.act_y4_remarks AS actY4Remarks,
                rc.calendar_status AS calendarStatus, rc.calendar_remarks AS calendarRemarks,
                rc.grievance_status AS grievanceStatus, rc.grievance AS grievance
         FROM acg_entry r
         INNER JOIN acg_details rc ON rc.report_id = r.id
         LEFT JOIN users u ON u.id = r.faculty_id
         WHERE DATE(r.report_date) = ?
         ORDER BY r.updated_at DESC, rc.client_name ASC`,
        [targetDate]
      ),
      pool.query(
        `SELECT id, report_id AS reportId, client_name AS clientName,
                report_date AS reportDate, status, remarks,
                updated_by AS updatedBy, updated_at AS updatedAt
         FROM grievance_resolutions
         WHERE report_date = ? OR DATE(updated_at) = ?
         ORDER BY updated_at DESC`,
        [targetDate, targetDate]
      ),
      pool.query(
        `SELECT id, name, created_at AS createdAt
         FROM clients
         WHERE DATE(created_at) = ?
         ORDER BY created_at DESC, name ASC`,
        [targetDate]
      ),
      pool.query(
        `SELECT id, 'other_faculty' AS visitType, start_date AS startDate, end_date AS endDate,
                duration, college_name AS collegeName, training, strength, details,
                document_name AS documentName, document_url AS documentUrl
         FROM inbound_visits
         WHERE start_date <= ? AND (end_date IS NULL OR end_date = '' OR end_date >= ?)
         UNION ALL
         SELECT id, 'our_faculty' AS visitType, start_date AS startDate, end_date AS endDate,
                duration, college_name AS collegeName, training, strength, details,
                document_name AS documentName, document_url AS documentUrl
         FROM outbound_visits
         WHERE start_date <= ? AND (end_date IS NULL OR end_date = '' OR end_date >= ?)
         ORDER BY startDate ASC, collegeName ASC`,
        [targetDate, targetDate, targetDate, targetDate]
      ),
      pool.query(
        `SELECT client_name AS clientName, year,
                ip1_redemption_date AS ip1RedemptionDate,
                ip2_redemption_date AS ip2RedemptionDate,
                ip1_redeemed AS ip1Redeemed,
                ip2_redeemed AS ip2Redeemed,
                remarks, updated_at AS updatedAt
         FROM redemption
         WHERE DATE(ip1_redemption_date) = ? OR DATE(ip2_redemption_date) = ?
         ORDER BY client_name ASC, year ASC`,
        [targetDate, targetDate]
      ),
    ]);

    res.json({
      ok: true,
      date: targetDate,
      acgReports,
      grievanceResolutions,
      enteredClients,
      collegeVisits,
      redemptions,
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

module.exports = {
  getCalendarEvents,
  postCalendarEvents,
  deleteCalendarEventsId,
  clearAllCalendarEvents,
  getTodaySummary,
};
