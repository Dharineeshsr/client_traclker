const { pool } = require("../config/db");
const {
  DRIVE_META_SELECT,
  ensureDefaultClientFolders,
  syncToGoogleSheet,
  safeJsonParse,
  countMarkedStudents,
  createNotification,
} = require("../utils/helpers");



async function postClients(req, res) {
  const { name } = req.body;
  if (!name) return res.status(400).json({ ok: false, error: "Client name required" });
  try {
    const cleanName = name.trim();
    await pool.query("INSERT IGNORE INTO clients (name) VALUES (?)", [cleanName]);
    await ensureDefaultClientFolders([cleanName], { createdBy: "System" }).catch(() => {});
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function deleteClientsName(req, res) {
  const { name } = req.params;
  try {
    await pool.query("DELETE FROM clients WHERE name = ?", [name]);
    await pool.query("DELETE FROM college_trainings WHERE college_name = ?", [name]).catch(() => {});
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

module.exports = {
  postClients,
  deleteClientsName,
};
