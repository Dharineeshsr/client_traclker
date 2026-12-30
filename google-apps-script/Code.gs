/**
 * Google Apps Script Web App for Client Tracker -> Google Sheets Sync
 *
 * Setup:
 * 1. Open your Google Sheet: https://docs.google.com/spreadsheets/d/1meq5W0xgdlk-bMJKGfkJSooGLnMyQ0XDalB9a86MFsI/edit
 * 2. Go to Extensions -> Apps Script
 * 3. Paste this entire code into Code.gs and save
 * 4. Click Deploy -> New deployment -> Select type: Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Copy the Web app URL and set GOOGLE_SHEETS_WEBHOOK_URL=<url> in your .env file
 */

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var tabName = payload.tabName || "Data";
    var rows = payload.rows || [];

    var ss = payload.spreadsheetId
      ? SpreadsheetApp.openById(payload.spreadsheetId)
      : SpreadsheetApp.getActiveSpreadsheet();

    var sheet = ss.getSheetByName(tabName);
    if (!sheet) {
      sheet = ss.insertSheet(tabName);
    }

    sheet.clearContents();

    if (rows.length === 0) {
      return ContentService.createTextOutput(
        JSON.stringify({ status: "ok", message: "Cleared empty tab", tabName: tabName })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    // Collect all unique keys across rows for headers
    var headers = [];
    var headerSet = {};
    rows.forEach(function (row) {
      Object.keys(row).forEach(function (key) {
        if (!headerSet[key]) {
          headerSet[key] = true;
          headers.push(key);
        }
      });
    });

    var values = [headers];
    rows.forEach(function (row) {
      var line = headers.map(function (h) {
        var val = row[h];
        if (val === null || val === undefined) return "";
        if (typeof val === "object") return JSON.stringify(val);
        return val;
      });
      values.push(line);
    });

    sheet.getRange(1, 1, values.length, headers.length).setValues(values);

    // Bold header row
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");

    return ContentService.createTextOutput(
      JSON.stringify({ status: "ok", tabName: tabName, rowsWritten: rows.length })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ status: "error", message: err.toString() })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
