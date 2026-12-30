const { pool } = require("../config/db");

/**
 * Sends a table's current rows to the configured Google Apps Script Web App.
 * Runs asynchronously and never throws, so it cannot break API responses.
 *
 * @param {string} tabName - Target sheet tab name (e.g., "ACG Details", "College Visits")
 * @param {Array<Object>} rows - Array of row objects to write
 */
async function syncRowsToSheet(tabName, rows) {
  const webhookUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL;
  if (!webhookUrl) return;

  const sanitizedRows = (Array.isArray(rows) ? rows : []).map((row) => {
    if (!row || typeof row !== "object") return row;
    const clean = { ...row };
    for (const [key, val] of Object.entries(clean)) {
      if (typeof val === "string" && (val.startsWith("data:") || val.length > 45000)) {
        clean[key] = "[Stored in DB]";
      }
    }
    return clean;
  });

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        spreadsheetId: process.env.GOOGLE_SHEET_ID || "1meq5W0xgdlk-bMJKGfkJSooGLnMyQ0XDalB9a86MFsI",
        tabName,
        rows: sanitizedRows,
        syncedAt: new Date().toISOString(),
      }),
    });

    if (!response.ok) {
      console.error(`[GoogleSheetsSync] Failed to sync "${tabName}": HTTP ${response.status}`);
    } else {
      const data = await response.json().catch(() => null);
      if (data && data.status === "error") {
        console.error(`[GoogleSheetsSync] Apps Script error for "${tabName}":`, data.message);
      }
    }
  } catch (err) {
    console.error(`[GoogleSheetsSync] Error syncing "${tabName}":`, err.message);
  }
}

/**
 * Queries a database table and syncs all its rows to the corresponding Google Sheet tab.
 *
 * @param {string} tabName - Target sheet tab name
 * @param {string} sql - SELECT query to fetch rows
 */
function triggerTableSync(tabName, sql) {
  if (!process.env.GOOGLE_SHEETS_WEBHOOK_URL) return;

  setImmediate(async () => {
    try {
      const [rows] = await pool.query(sql);
      await syncRowsToSheet(tabName, rows);
    } catch (err) {
      console.error(`[GoogleSheetsSync] Query error for "${tabName}":`, err.message);
    }
  });
}

const SYNC_TABLES = [
  { tabName: "Clients", sql: "SELECT * FROM clients ORDER BY id DESC" },
  { tabName: "Inbound Visits", sql: "SELECT * FROM inbound_visits ORDER BY id DESC" },
  { tabName: "Outbound Visits", sql: "SELECT * FROM outbound_visits ORDER BY id DESC" },
  { tabName: "Redemption", sql: "SELECT * FROM redemption ORDER BY id DESC" },
  { tabName: "Calendar", sql: "SELECT * FROM calendar_events ORDER BY id DESC" },
  { tabName: "Call Logs", sql: "SELECT * FROM call_logs ORDER BY id DESC" },
  { tabName: "Users", sql: "SELECT id, name, email, role, created_at FROM users ORDER BY id DESC" },
  { tabName: "acg_entry", sql: "SELECT * FROM acg_entry ORDER BY id DESC" },
  { tabName: "acg_details", sql: "SELECT * FROM acg_details ORDER BY id DESC" },
  { tabName: "Grievance Resolutions", sql: "SELECT * FROM grievance_resolutions ORDER BY id DESC" },
  { tabName: "Visit ID", sql: "SELECT * FROM visit_id ORDER BY id DESC" },
  { tabName: "Visit Drive Items", sql: "SELECT * FROM visit_drive_items ORDER BY id DESC" },
  { tabName: "Notifications", sql: "SELECT * FROM notifications ORDER BY id DESC" },
  { tabName: "Role Permissions", sql: "SELECT * FROM role_permissions ORDER BY role" },
  { tabName: "Easy Navigator Tables", sql: "SELECT * FROM easy_navigator_tables ORDER BY id DESC" },
];

/**
 * Syncs all tracked tables to the Google Sheet.
 */
async function syncAllTables() {
  if (!process.env.GOOGLE_SHEETS_WEBHOOK_URL) {
    return { synced: false, reason: "GOOGLE_SHEETS_WEBHOOK_URL is not configured in .env" };
  }

  const results = [];
  for (const { tabName, sql } of SYNC_TABLES) {
    try {
      const [rows] = await pool.query(sql);
      await syncRowsToSheet(tabName, rows);
      results.push({ tabName, count: rows.length, status: "ok" });
    } catch (err) {
      results.push({ tabName, status: "error", error: err.message });
    }
  }
  return { synced: true, results };
}

module.exports = {
  syncRowsToSheet,
  triggerTableSync,
  syncAllTables,
  SYNC_TABLES,
};
