const { pool } = require("../config/db");

const DRIVE_META_SELECT = `
  SELECT id, item_type AS itemType, parent_id AS parentId, name, college_name AS collegeName,
  hint, color, mime_type AS mimeType, file_size AS fileSize, content,
  (file_url IS NOT NULL AND file_url != '') AS hasFile,
  CASE WHEN item_type = 'link' THEN file_url ELSE NULL END AS fileUrl,
  created_by AS createdBy, updated_by AS updatedBy, created_at AS createdAt, updated_at AS updatedAt
  FROM visit_drive_items
`;

/**
 * Ensures every college in `colleges` has a folder under `parentId` in visit_drive_items.
 * Skips any college name (case-insensitive) that already exists as a folder at that level.
 */
async function ensureDefaultClientFolders(colleges = [], { parentId = "", createdBy = "System", color = "#5945ed" } = {}) {
  if (!Array.isArray(colleges) || colleges.length === 0) return [];
  const cleanParentId = String(parentId || "").trim();
  const [existingRows] = await pool.query(
    "SELECT name, college_name AS collegeName FROM visit_drive_items WHERE item_type = 'folder' AND parent_id = ?",
    [cleanParentId]
  );
  const existingSet = new Set();
  (existingRows || []).forEach((r) => {
    const n = (r.name || "").trim().toLowerCase();
    const c = (r.collegeName || "").trim().toLowerCase();
    if (n) existingSet.add(n);
    if (c) existingSet.add(c);
  });

  const createdItems = [];
  for (const col of colleges) {
    const colName = String(col || "").trim();
    if (!colName || existingSet.has(colName.toLowerCase())) continue;
    existingSet.add(colName.toLowerCase());
    const itemId = `folder_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await pool.query(
      `INSERT INTO visit_drive_items
        (id, item_type, parent_id, name, college_name, hint, color, created_by, updated_by)
       VALUES (?, 'folder', ?, ?, ?, 'Client College Folder', ?, ?, ?)`,
      [itemId, cleanParentId, colName, colName, color, createdBy, createdBy]
    );
    const [rows] = await pool.query(`${DRIVE_META_SELECT} WHERE id = ? LIMIT 1`, [itemId]);
    if (rows && rows[0]) createdItems.push(rows[0]);
  }
  return createdItems;
}


async function syncToGoogleSheet(payload) {
  // No-op: Data is kept purely in the MySQL database
  return;
}

function safeJsonParse(val, fallback) {
  if (!val) return fallback;
  if (typeof val === "object") return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

function countMarkedStudents(attRaw) {
  const parsed = safeJsonParse(attRaw, null);
  if (Array.isArray(parsed)) return parsed.length;
  if (parsed && typeof parsed === "object") {
    const uniq = new Set();
    Object.values(parsed).forEach((arr) => {
      if (Array.isArray(arr)) arr.forEach((id) => uniq.add(String(id)));
    });
    return uniq.size;
  }
  return 0;
}

async function createNotification({
  id,
  type = "info",
  title,
  message,
  targetRoles = "admin,coordinator",
  targetUserId = "",
  collegeName = "",
  linkPanel = "",
  linkSubtab = "",
  actorName = ""
}) {
  try {
    const notifId = id || `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await pool.query(
      `INSERT INTO notifications
        (id, type, title, message, target_roles, target_user_id, college_name, link_panel, link_subtab, actor_name, read_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         title = VALUES(title),
         message = VALUES(message),
         read_by = JSON_ARRAY(),
         created_at = CURRENT_TIMESTAMP`,
      [notifId, type, title, message, targetRoles, targetUserId, collegeName, linkPanel, linkSubtab, actorName, JSON.stringify([])]
    );
  } catch (err) {
    console.warn("[Notification] Insert warning:", err.message);
  }
}


module.exports = {
  DRIVE_META_SELECT,
  ensureDefaultClientFolders,
  syncToGoogleSheet,
  safeJsonParse,
  countMarkedStudents,
  createNotification,
};
