const { pool } = require("../config/db");
const {
  DRIVE_META_SELECT,
  ensureDefaultClientFolders,
  syncToGoogleSheet,
  safeJsonParse,
  countMarkedStudents,
  createNotification,
} = require("../utils/helpers");



async function getNavigatorTables(req, res) {
  try {
    const [rows] = await pool.query(
      "SELECT id, title, columns_json AS columnsJson, rows_json AS rowsJson, sort_order AS sortOrder, updated_by AS updatedBy, updated_at AS updatedAt FROM easy_navigator_tables ORDER BY sort_order ASC, id ASC"
    );
    const tables = (rows || []).map((t) => {
      const parsedCols = safeJsonParse(t.columnsJson, null);
      const parsedRows = safeJsonParse(t.rowsJson, []);
      return {
        id: t.id,
        title: t.title,
        ...(Array.isArray(parsedCols) && parsedCols.length > 0 ? { columns: parsedCols } : {}),
        rows: Array.isArray(parsedRows) ? parsedRows : [],
        updatedBy: t.updatedBy || "",
        updatedAt: t.updatedAt
      };
    });
    res.json({ ok: true, tables });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postNavigatorTablesSync(req, res) {
  const { tables, updatedBy = "" } = req.body;
  if (!Array.isArray(tables)) {
    return res.status(400).json({ ok: false, error: "tables array is required" });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query("DELETE FROM easy_navigator_tables");
    for (let i = 0; i < tables.length; i++) {
      const tbl = tables[i] || {};
      const tblId = String(tbl.id || `tbl-${Date.now()}-${i}`).trim();
      const tblTitle = String(tbl.title || "Untitled Table").trim();
      const colsJson = Array.isArray(tbl.columns) && tbl.columns.length > 0 ? JSON.stringify(tbl.columns) : null;
      const rowsJson = JSON.stringify(Array.isArray(tbl.rows) ? tbl.rows : []);
      await conn.query(
        `INSERT INTO easy_navigator_tables (id, title, columns_json, rows_json, sort_order, updated_by)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [tblId, tblTitle, colsJson, rowsJson, i, String(updatedBy || "").trim()]
      );
    }
    await conn.commit();
    res.json({ ok: true, count: tables.length });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    conn.release();
  }
}

module.exports = {
  getNavigatorTables,
  postNavigatorTablesSync,
};
