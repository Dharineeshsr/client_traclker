const { pool } = require("../config/db");
const {
  DRIVE_META_SELECT,
  ensureDefaultClientFolders,
  syncToGoogleSheet,
  safeJsonParse,
  countMarkedStudents,
  createNotification,
} = require("../utils/helpers");



async function getNotifications(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT id, type, title, message, target_roles AS targetRoles, target_user_id AS targetUserId,
       college_name AS collegeName, link_panel AS linkPanel, link_subtab AS linkSubtab,
       actor_name AS actorName, read_by AS readBy, created_at AS createdAt
       FROM notifications
       ORDER BY created_at DESC
       LIMIT 100`
    );
    res.json({ ok: true, notifications: rows || [] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postNotificationsRead(req, res) {
  const { userId, notificationIds = [], markAll = false } = req.body;
  if (!userId) {
    return res.status(400).json({ ok: false, error: "userId is required" });
  }
  try {
    let rows;
    if (markAll) {
      [rows] = await pool.query("SELECT id, read_by AS readBy FROM notifications");
    } else if (Array.isArray(notificationIds) && notificationIds.length > 0) {
      const placeholders = notificationIds.map(() => "?").join(",");
      [rows] = await pool.query(`SELECT id, read_by AS readBy FROM notifications WHERE id IN (${placeholders})`, notificationIds);
    } else {
      return res.json({ ok: true });
    }

    for (const row of rows || []) {
      const arr = safeJsonParse(row.readBy, []);
      const list = Array.isArray(arr) ? arr : [];
      if (!list.includes(userId)) {
        list.push(userId);
        await pool.query("UPDATE notifications SET read_by = ? WHERE id = ?", [JSON.stringify(list), row.id]);
      }
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

module.exports = {
  getNotifications,
  postNotificationsRead,
};
