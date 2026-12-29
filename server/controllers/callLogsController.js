const { pool } = require("../config/db");
const {
  DRIVE_META_SELECT,
  ensureDefaultClientFolders,
  safeJsonParse,
  countMarkedStudents,
  createNotification,
} = require("../utils/helpers");



async function getCallLogs(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT id, DATE_FORMAT(call_date, '%Y-%m-%d') AS callDate,
              call_time AS callTime, client_name AS clientName,
              contact_person AS contactPerson, phone_number AS phoneNumber,
              call_type AS callType, purpose, outcome, notes,
              logged_by AS loggedBy,
              created_at AS createdAt, updated_at AS updatedAt
       FROM call_logs
       ORDER BY call_date DESC, created_at DESC`
    );
    res.json({ ok: true, logs: rows || [] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postCallLogs(req, res) {
  try {
    const body = req.body || {};
    const id = String(body.id || `call-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`).trim();
    const callDate = String(body.callDate || "").slice(0, 10);
    const clientName = String(body.clientName || "").trim();
    const purpose = String(body.purpose || "").trim();
    if (!callDate || !clientName || !purpose) {
      return res.status(400).json({ ok: false, error: "callDate, clientName, and purpose are required" });
    }
    const callTime = String(body.callTime || "").trim();
    const contactPerson = String(body.contactPerson || "").trim();
    const phoneNumber = String(body.phoneNumber || "").trim();
    const callType = body.callType === "Inbound" ? "Inbound" : "Outbound";
    const outcome = String(body.outcome || "").trim();
    const notes = String(body.notes || "").trim();
    const loggedBy = String(body.loggedBy || "").trim();

    await pool.query(
      `INSERT INTO call_logs
         (id, call_date, call_time, client_name, contact_person, phone_number, call_type, purpose, outcome, notes, logged_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         call_date = VALUES(call_date),
         call_time = VALUES(call_time),
         client_name = VALUES(client_name),
         contact_person = VALUES(contact_person),
         phone_number = VALUES(phone_number),
         call_type = VALUES(call_type),
         purpose = VALUES(purpose),
         outcome = VALUES(outcome),
         notes = VALUES(notes),
         logged_by = VALUES(logged_by)`,
      [id, callDate, callTime, clientName, contactPerson, phoneNumber, callType, purpose, outcome, notes, loggedBy]
    );

    const [rows] = await pool.query(
      `SELECT id, DATE_FORMAT(call_date, '%Y-%m-%d') AS callDate,
              call_time AS callTime, client_name AS clientName,
              contact_person AS contactPerson, phone_number AS phoneNumber,
              call_type AS callType, purpose, outcome, notes,
              logged_by AS loggedBy,
              created_at AS createdAt, updated_at AS updatedAt
       FROM call_logs WHERE id = ?`,
      [id]
    );
    res.json({ ok: true, log: rows[0] || { id, callDate, callTime, clientName, contactPerson, phoneNumber, callType, purpose, outcome, notes, loggedBy } });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function deleteCallLogsId(req, res) {
  try {
    const id = String(req.params.id || "").trim();
    if (!id) return res.status(400).json({ ok: false, error: "Missing call log id" });
    await pool.query("DELETE FROM call_logs WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function bulkDeleteCallLogs(req, res) {
  try {
    const { ids } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ ok: false, error: "No call log ids provided" });
    }
    await pool.query("DELETE FROM call_logs WHERE id IN (?)", [ids]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

module.exports = {
  getCallLogs,
  postCallLogs,
  deleteCallLogsId,
  bulkDeleteCallLogs,
};
