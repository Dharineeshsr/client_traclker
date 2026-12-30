const fs = require("fs");
const path = require("path");
const { pool } = require("../config/db");
const { triggerTableSync } = require("../utils/googleSheetsSync");
const {
  DRIVE_META_SELECT,
  ensureDefaultClientFolders,
  safeJsonParse,
  countMarkedStudents,
  createNotification,
} = require("../utils/helpers");

// Visit Notes & Documents Drive Endpoints (Folders by College, Files, Rich Notes, Links)








async function postVisits(req, res) {
  const { visitRow } = req.body;
  if (!visitRow || !visitRow.collegeName) {
    return res.status(400).json({ ok: false, error: "Missing college visit row" });
  }

  const visitType = visitRow.visitType === "other_faculty" ? "other_faculty" : "our_faculty";
  const targetTable = visitType === "other_faculty" ? "inbound_visits" : "outbound_visits";
  const otherTable = visitType === "other_faculty" ? "outbound_visits" : "inbound_visits";
  const visitId = visitRow.id || `vis-${Date.now()}`;

  try {
    await pool.query(
      `INSERT INTO ${targetTable} (id, visit_type, start_date, end_date, duration, college_name, training, strength, details, document_name, document_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         visit_type = VALUES(visit_type),
         start_date = VALUES(start_date),
         end_date = VALUES(end_date),
         duration = VALUES(duration),
         college_name = VALUES(college_name),
         training = VALUES(training),
         strength = VALUES(strength),
         details = VALUES(details),
         document_name = VALUES(document_name),
         document_url = VALUES(document_url)`,
      [
        visitId,
        visitType,
        visitRow.startDate || "",
        visitRow.endDate || "",
        visitRow.duration || "",
        visitRow.collegeName || "",
        visitRow.training || "",
        visitRow.strength || "",
        visitRow.details || "",
        visitRow.documentName || null,
        visitRow.documentUrl || null
      ]
    );
    await pool.query(`DELETE FROM ${otherTable} WHERE id = ?`, [visitId]);

    triggerTableSync("Inbound Visits", "SELECT * FROM inbound_visits ORDER BY id DESC");
    triggerTableSync("Outbound Visits", "SELECT * FROM outbound_visits ORDER BY id DESC");

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postVisitsBulk(req, res) {
  const { rows } = req.body;
  if (!Array.isArray(rows) || rows.length === 0) {
    return res.json({ ok: true, count: 0 });
  }

  try {
    const mapRow = (r, type) => [
      r.id || `vis-import-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      type,
      r.startDate || "",
      r.endDate || "",
      r.duration || "",
      r.collegeName || "",
      r.training || "",
      r.strength || "",
      r.details || "",
      r.documentName || null,
      r.documentUrl || null
    ];

    const outboundValues = rows
      .filter((r) => (r.visitType || "our_faculty") !== "other_faculty")
      .map((r) => mapRow(r, "our_faculty"));
    const inboundValues = rows
      .filter((r) => r.visitType === "other_faculty")
      .map((r) => mapRow(r, "other_faculty"));

    const bulkSql = (table) =>
      `INSERT INTO ${table} (id, visit_type, start_date, end_date, duration, college_name, training, strength, details, document_name, document_url)
       VALUES ?
       ON DUPLICATE KEY UPDATE
         visit_type = VALUES(visit_type),
         start_date = VALUES(start_date),
         end_date = VALUES(end_date),
         duration = VALUES(duration),
         college_name = VALUES(college_name),
         training = VALUES(training),
         strength = VALUES(strength),
         details = VALUES(details),
         document_name = VALUES(document_name),
         document_url = VALUES(document_url)`;

    if (inboundValues.length > 0) {
      await pool.query(bulkSql("inbound_visits"), [inboundValues]);
    }
    if (outboundValues.length > 0) {
      await pool.query(bulkSql("outbound_visits"), [outboundValues]);
    }

    triggerTableSync("Inbound Visits", "SELECT * FROM inbound_visits ORDER BY id DESC");
    triggerTableSync("Outbound Visits", "SELECT * FROM outbound_visits ORDER BY id DESC");

    res.json({ ok: true, count: rows.length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function deleteVisitsId(req, res) {
  const { id } = req.params;
  try {
    await pool.query("DELETE FROM inbound_visits WHERE id = ?", [id]);
    await pool.query("DELETE FROM outbound_visits WHERE id = ?", [id]);
    triggerTableSync("Inbound Visits", "SELECT * FROM inbound_visits ORDER BY id DESC");
    triggerTableSync("Outbound Visits", "SELECT * FROM outbound_visits ORDER BY id DESC");
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postVisitsBulkDelete(req, res) {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.json({ ok: true, count: 0 });
  }
  try {
    await pool.query("DELETE FROM inbound_visits WHERE id IN (?)", [ids]);
    await pool.query("DELETE FROM outbound_visits WHERE id IN (?)", [ids]);
    triggerTableSync("Inbound Visits", "SELECT * FROM inbound_visits ORDER BY id DESC");
    triggerTableSync("Outbound Visits", "SELECT * FROM outbound_visits ORDER BY id DESC");
    res.json({ ok: true, count: ids.length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function getVisitNotes(req, res) {
  try {
    const userId = req.query.userId ? req.query.userId.trim() : (req.query.clientName ? req.query.clientName.trim() : 'personal');
    let query = "SELECT id, client_name AS clientName, title, content, documents, updated_by AS updatedBy, updated_at AS updatedAt FROM visit_id WHERE id = ? OR client_name = ? LIMIT 1";
    const [rows] = await pool.query(query, [`notes-${userId}`, userId]);
    if (rows && rows.length > 0) {
      res.json({ ok: true, note: rows[0] });
    } else {
      res.json({ ok: true, note: { id: `notes-${userId}`, clientName: userId, title: 'My Notes & Documents', content: '', documents: [], updatedBy: '', updatedAt: null } });
    }
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postVisitNotes(req, res) {
  const { id, clientName, title, content, documents, updatedBy } = req.body;
  try {
    const uKey = (clientName || id || 'personal').trim();
    const docId = id || `notes-${uKey}`;
    const docTitle = (title || 'My Notes & Documents').trim();
    const docContent = content !== undefined ? content : '';
    const docsJson = documents ? (typeof documents === 'string' ? documents : JSON.stringify(documents)) : JSON.stringify([]);
    const docUpdatedBy = (updatedBy || '').trim();

    await pool.query(
      `INSERT INTO visit_id (id, client_name, title, content, documents, updated_by)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         client_name = VALUES(client_name),
         title = VALUES(title),
         content = VALUES(content),
         documents = VALUES(documents),
         updated_by = VALUES(updated_by)`,
      [docId, uKey, docTitle, docContent, docsJson, docUpdatedBy]
    );

    res.json({
      ok: true,
      note: {
        id: docId,
        clientName: uKey,
        title: docTitle,
        content: docContent,
        documents: typeof docsJson === 'string' ? JSON.parse(docsJson) : docsJson,
        updatedBy: docUpdatedBy,
        updatedAt: new Date().toISOString()
      }
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function getVisitDrive(req, res) {
  try {
    const parentId = req.query.parentId !== undefined ? String(req.query.parentId) : null;
    const sql = parentId !== null
      ? `${DRIVE_META_SELECT} WHERE parent_id = ? ORDER BY (item_type = 'folder') DESC, updated_at DESC, name ASC`
      : `${DRIVE_META_SELECT} ORDER BY (item_type = 'folder') DESC, updated_at DESC, name ASC`;
    const [rows] = parentId !== null ? await pool.query(sql, [parentId]) : await pool.query(sql);
    res.json({ ok: true, items: rows || [] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function getVisitDriveId(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT id, item_type AS itemType, parent_id AS parentId, name, college_name AS collegeName,
       hint, color, mime_type AS mimeType, file_size AS fileSize, content, file_url AS fileUrl,
       created_by AS createdBy, updated_by AS updatedBy, created_at AS createdAt, updated_at AS updatedAt
       FROM visit_drive_items WHERE id = ? LIMIT 1`,
      [req.params.id]
    );
    if (!rows || rows.length === 0) {
      return res.status(404).json({ ok: false, error: "Item not found" });
    }
    res.json({ ok: true, item: rows[0] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postVisitDrive(req, res) {
  const {
    id,
    itemType = "file",
    parentId = "",
    name,
    collegeName = "",
    hint = "",
    color = "",
    mimeType = "",
    fileSize = "",
    content = "",
    fileUrl = "",
    createdBy = "",
    updatedBy = ""
  } = req.body;

  if (!name || !String(name).trim()) {
    return res.status(400).json({ ok: false, error: "Item name is required" });
  }

  try {
    const itemId = id || `${itemType}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const cleanName = String(name).trim();
    const cleanParentId = String(parentId || "").trim();
    const cleanCollege = String(collegeName || "").trim();
    const cleanHint = String(hint || "").trim();
    const cleanColor = String(color || "").trim();
    const cleanMime = String(mimeType || "").trim();
    const cleanSize = String(fileSize || "").trim();
    const cleanAuthor = String(updatedBy || createdBy || "User").trim();
    const cleanCreator = String(createdBy || updatedBy || "User").trim();

    await pool.query(
      `INSERT INTO visit_drive_items
        (id, item_type, parent_id, name, college_name, hint, color, mime_type, file_size, content, file_url, created_by, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         parent_id = VALUES(parent_id),
         name = VALUES(name),
         college_name = VALUES(college_name),
         hint = VALUES(hint),
         color = VALUES(color),
         mime_type = VALUES(mime_type),
         file_size = VALUES(file_size),
         content = VALUES(content),
         file_url = COALESCE(NULLIF(VALUES(file_url), ''), file_url),
         updated_by = VALUES(updated_by)`,
      [itemId, itemType, cleanParentId, cleanName, cleanCollege, cleanHint, cleanColor, cleanMime, cleanSize, content || "", fileUrl || "", cleanCreator, cleanAuthor]
    );

    const [rows] = await pool.query(`${DRIVE_META_SELECT} WHERE id = ? LIMIT 1`, [itemId]);
    triggerTableSync("Visit Drive Items", "SELECT * FROM visit_drive_items ORDER BY id DESC");
    res.json({ ok: true, item: rows[0] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postVisitDriveBulkFolders(req, res) {
  const { colleges = [], parentId = "", createdBy = "User", color = "#5945ed" } = req.body;
  if (!Array.isArray(colleges) || colleges.length === 0) {
    return res.status(400).json({ ok: false, error: "colleges array is required" });
  }
  try {
    const createdItems = await ensureDefaultClientFolders(colleges, {
      parentId,
      createdBy,
      color
    });
    res.json({ ok: true, items: createdItems });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function patchVisitDriveId(req, res) {
  const { id } = req.params;
  const { name, parentId, collegeName, hint, color, content, fileUrl, updatedBy } = req.body;
  try {
    const fields = [];
    const values = [];
    if (name !== undefined) { fields.push("name = ?"); values.push(String(name).trim()); }
    if (parentId !== undefined) { fields.push("parent_id = ?"); values.push(String(parentId || "").trim()); }
    if (collegeName !== undefined) { fields.push("college_name = ?"); values.push(String(collegeName || "").trim()); }
    if (hint !== undefined) { fields.push("hint = ?"); values.push(String(hint || "").trim()); }
    if (color !== undefined) { fields.push("color = ?"); values.push(String(color || "").trim()); }
    if (content !== undefined) { fields.push("content = ?"); values.push(content); }
    if (fileUrl !== undefined) { fields.push("file_url = ?"); values.push(fileUrl); }
    if (updatedBy !== undefined) { fields.push("updated_by = ?"); values.push(String(updatedBy || "").trim()); }

    if (fields.length === 0) {
      return res.status(400).json({ ok: false, error: "No fields to update" });
    }
    values.push(id);
    await pool.query(`UPDATE visit_drive_items SET ${fields.join(", ")} WHERE id = ?`, values);
    const [rows] = await pool.query(`${DRIVE_META_SELECT} WHERE id = ? LIMIT 1`, [id]);
    if (!rows || rows.length === 0) {
      return res.status(404).json({ ok: false, error: "Item not found" });
    }
    triggerTableSync("Visit Drive Items", "SELECT * FROM visit_drive_items ORDER BY id DESC");
    res.json({ ok: true, item: rows[0] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function deleteVisitDriveId(req, res) {
  const { id } = req.params;
  try {
    const [allRows] = await pool.query("SELECT id, parent_id AS parentId FROM visit_drive_items");
    const toDelete = new Set([id]);
    let added = true;
    while (added) {
      added = false;
      for (const r of allRows) {
        if (r.parentId && toDelete.has(r.parentId) && !toDelete.has(r.id)) {
          toDelete.add(r.id);
          added = true;
        }
      }
    }
    const ids = Array.from(toDelete);
    if (ids.length > 0) {
      const placeholders = ids.map(() => "?").join(",");
      await pool.query(`DELETE FROM visit_drive_items WHERE id IN (${placeholders})`, ids);
    }
    triggerTableSync("Visit Drive Items", "SELECT * FROM visit_drive_items ORDER BY id DESC");
    res.json({ ok: true, deletedIds: ids });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function uploadVisitDocument(req, res) {
  const { name, dataUrl } = req.body || {};
  if (!name || !dataUrl || typeof dataUrl !== "string" || !dataUrl.includes(",")) {
    return res.status(400).json({ ok: false, error: "Invalid file payload" });
  }
  try {
    const base64 = dataUrl.split(",")[1];
    const buffer = Buffer.from(base64, "base64");
    const uploadDir = path.join(__dirname, "..", "..", "uploads", "visits");
    fs.mkdirSync(uploadDir, { recursive: true });
    const safeName = String(name).replace(/[^a-zA-Z0-9._-]/g, "_");
    const fileName = `${Date.now()}-${safeName}`;
    fs.writeFileSync(path.join(uploadDir, fileName), buffer);

    const baseUrl = process.env.PUBLIC_URL || `${req.protocol}://${req.get("host")}`;
    const url = `${baseUrl}/uploads/visits/${fileName}`;
    res.json({ ok: true, name, url });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

module.exports = {
  uploadVisitDocument,
  postVisits,
  postVisitsBulk,
  deleteVisitsId,
  postVisitsBulkDelete,
  getVisitNotes,
  postVisitNotes,
  getVisitDrive,
  getVisitDriveId,
  postVisitDrive,
  postVisitDriveBulkFolders,
  patchVisitDriveId,
  deleteVisitDriveId,
};
