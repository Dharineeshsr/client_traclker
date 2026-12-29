const { pool } = require("../config/db");
const {
  DRIVE_META_SELECT,
  ensureDefaultClientFolders,
  safeJsonParse,
  countMarkedStudents,
  createNotification,
} = require("../utils/helpers");



async function getClients(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT name, spoc_name AS spocName, spoc_designation AS spocDesignation,
              spoc_email AS spocEmail, spoc_phone AS spocPhone, spoc_alt_phone AS spocAltPhone
       FROM clients ORDER BY name ASC`
    );
    res.json({ ok: true, clients: rows });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postClients(req, res) {
  const { name, spoc } = req.body;
  if (!name) return res.status(400).json({ ok: false, error: "Client name required" });
  try {
    const cleanName = name.trim();
    const spocName = (spoc?.name || req.body.spocName || "").trim();
    const spocDesignation = (spoc?.designation || req.body.spocDesignation || "").trim();
    const spocEmail = (spoc?.email || req.body.spocEmail || "").trim();
    const spocPhone = (spoc?.phone || req.body.spocPhone || "").trim();
    const spocAltPhone = (spoc?.altPhone || req.body.spocAltPhone || "").trim();

    await pool.query(
      `INSERT IGNORE INTO clients (name, spoc_name, spoc_designation, spoc_email, spoc_phone, spoc_alt_phone)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [cleanName, spocName, spocDesignation, spocEmail, spocPhone, spocAltPhone]
    );
    await ensureDefaultClientFolders([cleanName], { createdBy: "System" }).catch(() => {});
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function putClientsName(req, res) {
  const { name } = req.params;
  const { spoc, newName } = req.body;
  try {
    const spocName = (spoc?.name ?? req.body.spocName ?? "").trim();
    const spocDesignation = (spoc?.designation ?? req.body.spocDesignation ?? "").trim();
    const spocEmail = (spoc?.email ?? req.body.spocEmail ?? "").trim();
    const spocPhone = (spoc?.phone ?? req.body.spocPhone ?? "").trim();
    const spocAltPhone = (spoc?.altPhone ?? req.body.spocAltPhone ?? "").trim();

    if (newName && newName.trim() && newName.trim() !== name) {
      await pool.query(
        `UPDATE clients
         SET name = ?, spoc_name = ?, spoc_designation = ?, spoc_email = ?, spoc_phone = ?, spoc_alt_phone = ?
         WHERE name = ?`,
        [newName.trim(), spocName, spocDesignation, spocEmail, spocPhone, spocAltPhone, name]
      );
    } else {
      await pool.query(
        `UPDATE clients
         SET spoc_name = ?, spoc_designation = ?, spoc_email = ?, spoc_phone = ?, spoc_alt_phone = ?
         WHERE name = ?`,
        [spocName, spocDesignation, spocEmail, spocPhone, spocAltPhone, name]
      );
    }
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
  getClients,
  postClients,
  putClientsName,
  deleteClientsName,
};
