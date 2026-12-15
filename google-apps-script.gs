/**
 * Google Apps Script for Client Tracker
 * Target Spreadsheet ID: 1qVaJ33gq2IcBon1GbKCbOhm1onOAJRHNtytGzN6Pmns
 *
 * Setup:
 * 1. Open your Google Sheet -> Extensions -> Apps Script
 * 2. Paste this entire file into Code.gs and Save
 * 3. Click Deploy -> New deployment -> Select type: Web app
 * 4. Execute as: Me | Who has access: Anyone
 * 5. Copy the Web App URL and paste it in the app (or DEFAULT_SCRIPT_URL in app.js)
 */

const SPREADSHEET_ID = "1qVaJ33gq2IcBon1GbKCbOhm1onOAJRHNtytGzN6Pmns";

const SUBMISSIONS_SHEET = "Submissions";
const FACULTIES_SHEET = "Faculties";
const TRAINING_SHEET = "Training Details";
const VISITS_SHEET = "College Visits";
const GRIEVANCES_SHEET = "Grievance Redressal";

const SUBMISSIONS_HEADERS = [
  "Report ID",
  "Date",
  "Faculty ID",
  "Faculty Name",
  "Department",
  "Client Name",
  "Activity 1st Year",
  "Activity 1st Remarks",
  "Activity 2nd Year",
  "Activity 2nd Remarks",
  "Activity 3rd Year",
  "Activity 3rd Remarks",
  "Calendar Status",
  "Calendar Remarks",
  "Grievance",
  "Updated At"
];

const FACULTIES_HEADERS = [
  "Faculty ID",
  "Full Name",
  "Department",
  "Username",
  "Password",
  "Clients",
  "Created At"
];

const TRAINING_HEADERS = [
  "ID",
  "Type",
  "Duration",
  "Start Date",
  "End Date",
  "Time",
  "College Name",
  "Year",
  "Training",
  "Strength",
  "Trainer",
  "Created At"
];

const VISITS_HEADERS = [
  "ID",
  "Visit Type",
  "Start Date",
  "End Date",
  "Duration",
  "College Name",
  "Training",
  "Strength",
  "Details",
  "Created At"
];

const GRIEVANCES_HEADERS = [
  "Resolution ID",
  "Client Name",
  "Report Date",
  "Status",
  "Remarks",
  "Updated By",
  "Updated At"
];

function getSpreadsheet_() {
  return SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SPREADSHEET_ID);
}

function ensureSheet_(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    const headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setFontWeight("bold");
    headerRange.setBackground("#eff6ff");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function initSheets_() {
  const ss = getSpreadsheet_();
  const subSheet = ensureSheet_(ss, SUBMISSIONS_SHEET, SUBMISSIONS_HEADERS);
  const facSheet = ensureSheet_(ss, FACULTIES_SHEET, FACULTIES_HEADERS);
  const trainSheet = ensureSheet_(ss, TRAINING_SHEET, TRAINING_HEADERS);
  const visitSheet = ensureSheet_(ss, VISITS_SHEET, VISITS_HEADERS);
  const grievSheet = ensureSheet_(ss, GRIEVANCES_SHEET, GRIEVANCES_HEADERS);

  // Seed default faculties if Faculties tab only has header row
  if (facSheet.getLastRow() === 1) {
    const now = new Date().toISOString();
    const defaultClients = "NPR, AVS, SINCET, IFET, IG, ARJUN";
    facSheet.appendRow(["u-fac-1", "Dr. Priya Sharma", "Computer Science", "priya", "pass123", defaultClients, now]);
    facSheet.appendRow(["u-fac-2", "Prof. Arjun Nair", "Management Studies", "arjun", "pass123", defaultClients, now]);
  }

  // Seed sample training data if Training tab only has header row
  if (trainSheet.getLastRow() === 1) {
    const now = new Date().toISOString();
    trainSheet.appendRow(["tr-1", "online", "3 Days", "", "", "09:30 AM - 04:30 PM", "NPR", "3rd Year", "Full Stack Web Development", "120", "John Doe", now]);
    trainSheet.appendRow(["tr-2", "online", "5 Days", "", "", "10:00 AM - 04:00 PM", "AVS", "2nd Year", "Python & Data Science", "90", "Jane Smith", now]);
    trainSheet.appendRow(["tr-3", "online", "2 Days", "", "", "09:00 AM - 03:00 PM", "SINCET", "1st Year", "Soft Skills & Aptitude", "150", "Alex Johnson", now]);
    trainSheet.appendRow(["tr-4", "offline", "4 Days", "2026-11-15", "2026-11-18", "09:30 AM - 04:30 PM", "IFET", "3rd Year", "Embedded Systems & IoT", "80", "Michael Brown", now]);
  }

  // Seed sample college visits data if College Visits tab only has header row
  if (visitSheet.getLastRow() === 1) {
    const now = new Date().toISOString();
    visitSheet.appendRow(["vis-1", "our_faculty", "2026-11-14", "2026-11-16", "3 Days", "NPR", "Full Stack Web Bootcamp", "120", "Conducted practical web sessions", now]);
    visitSheet.appendRow(["vis-2", "other_faculty", "2026-11-20", "2026-11-21", "2 Days", "AVS", "AI & ML Workshop", "90", "External expert guest lecture", now]);
  }

  return { subSheet, facSheet, trainSheet, visitSheet, grievSheet };
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function readAllData_() {
  const { subSheet, facSheet, trainSheet } = initSheets_();

  const facValues = facSheet.getDataRange().getValues();
  const faculties = [];
  for (let i = 1; i < facValues.length; i++) {
    const row = facValues[i];
    if (!row[0] && !row[3]) continue;
    faculties.push({
      id: String(row[0] || ""),
      role: "faculty",
      name: String(row[1] || ""),
      department: String(row[2] || ""),
      username: String(row[3] || ""),
      password: String(row[4] || ""),
      clients: String(row[5] || "")
        .split(",")
        .map(function (s) { return s.trim(); })
        .filter(Boolean)
    });
  }

  const trainValues = trainSheet.getDataRange().getValues();
  const trainingDetails = [];
  for (let i = 1; i < trainValues.length; i++) {
    const row = trainValues[i];
    if (!row[0] && !row[1] && !row[2]) continue;

    // Check if new 11/12-column format or legacy format
    if (row.length >= 10 && (String(row[1]).toLowerCase() === "online" || String(row[1]).toLowerCase() === "offline")) {
      const sDate = row[3] instanceof Date ? Utilities.formatDate(row[3], Session.getScriptTimeZone(), "yyyy-MM-dd") : String(row[3] || "");
      const eDate = row[4] instanceof Date ? Utilities.formatDate(row[4], Session.getScriptTimeZone(), "yyyy-MM-dd") : String(row[4] || "");
      const hasTrainerCol = row.length >= 12;
      trainingDetails.push({
        id: String(row[0] || ("tr-" + i)),
        trainingType: String(row[1] || "online").toLowerCase(),
        duration: String(row[2] || ""),
        startDate: sDate,
        endDate: eDate,
        time: String(row[5] || ""),
        collegeName: String(row[6] || ""),
        year: String(row[7] || ""),
        training: String(row[8] || ""),
        strength: String(row[9] || ""),
        trainer: hasTrainerCol ? String(row[10] || "") : "",
        createdAt: hasTrainerCol
          ? (row[11] instanceof Date ? row[11].toISOString() : String(row[11] || ""))
          : (row[10] instanceof Date ? row[10].toISOString() : String(row[10] || ""))
      });
    } else {
      // Legacy 8-column layout without trainingType/startDate/endDate -> default to online
      trainingDetails.push({
        id: String(row[0] || ("tr-" + i)),
        trainingType: "online",
        duration: String(row[1] || ""),
        startDate: "",
        endDate: "",
        time: String(row[2] || ""),
        collegeName: String(row[3] || ""),
        year: String(row[4] || ""),
        training: String(row[5] || ""),
        strength: String(row[6] || ""),
        trainer: "",
        createdAt: row[7] instanceof Date ? row[7].toISOString() : String(row[7] || "")
      });
    }
  }

  const visitValues = visitSheet.getDataRange().getValues();
  const collegeVisits = [];
  for (let i = 1; i < visitValues.length; i++) {
    const row = visitValues[i];
    if (!row[0] && !row[1] && !row[5]) continue;
    const sDate = row[2] instanceof Date ? Utilities.formatDate(row[2], Session.getScriptTimeZone(), "yyyy-MM-dd") : String(row[2] || "");
    const eDate = row[3] instanceof Date ? Utilities.formatDate(row[3], Session.getScriptTimeZone(), "yyyy-MM-dd") : String(row[3] || "");
    collegeVisits.push({
      id: String(row[0] || ("vis-" + i)),
      visitType: String(row[1] || "our_faculty").toLowerCase(),
      startDate: sDate,
      endDate: eDate,
      duration: String(row[4] || ""),
      collegeName: String(row[5] || ""),
      training: String(row[6] || ""),
      strength: String(row[7] || ""),
      details: String(row[8] || ""),
      createdAt: row[9] instanceof Date ? row[9].toISOString() : String(row[9] || "")
    });
  }

  const subValues = subSheet.getDataRange().getValues();
  const grouped = {};
  for (let i = 1; i < subValues.length; i++) {
    const row = subValues[i];
    const reportId = String(row[0] || "");
    const dateVal = row[1] instanceof Date
      ? Utilities.formatDate(row[1], Session.getScriptTimeZone(), "yyyy-MM-dd")
      : String(row[1] || "");
    const facultyId = String(row[2] || "");
    const clientName = String(row[5] || "");
    if (!facultyId || !dateVal || !clientName) continue;

    const key = facultyId + "__" + dateVal;
    if (!grouped[key]) {
      grouped[key] = {
        id: reportId || ("r-" + facultyId + "-" + dateVal),
        facultyId: facultyId,
        date: dateVal,
        clients: [],
        updatedAt: row[15] instanceof Date ? row[15].toISOString() : String(row[15] || row[11] || "")
      };
    }

    // Support both 16-column format (with 1st, 2nd, 3rd year) and legacy 12-column format
    const has16Cols = row.length >= 16 && (row[6] !== undefined && row[8] !== undefined && row[10] !== undefined);
    let actYears = null;
    let status = "";
    let remarks = "";
    let calStatus = "";
    let calRemarks = "";
    let grievance = "";

    if (has16Cols && (row[6] || row[8] || row[10])) {
      const y1St = String(row[6] || "") === "Not Completed" ? "not_completed" : String(row[6] || "") === "Completed" ? "completed" : "";
      const y2St = String(row[8] || "") === "Not Completed" ? "not_completed" : String(row[8] || "") === "Completed" ? "completed" : "";
      const y3St = String(row[10] || "") === "Not Completed" ? "not_completed" : String(row[10] || "") === "Completed" ? "completed" : "";
      actYears = {
        y1: { status: y1St, remarks: String(row[7] || "") },
        y2: { status: y2St, remarks: String(row[9] || "") },
        y3: { status: y3St, remarks: String(row[11] || "") }
      };
      if (y1St === "not_completed" || y2St === "not_completed" || y3St === "not_completed") {
        status = "not_completed";
      } else if (y1St === "completed" && y2St === "completed" && y3St === "completed") {
        status = "completed";
      } else if (y1St === "completed" || y2St === "completed" || y3St === "completed") {
        status = "completed";
      }
      calStatus = String(row[12] || "") === "Not Completed" ? "not_completed" : String(row[12] || "") === "Completed" ? "completed" : "";
      calRemarks = String(row[13] || "");
      grievance = String(row[14] || "");
    } else {
      status = String(row[6] || "") === "Not Completed" ? "not_completed" : String(row[6] || "") === "Completed" ? "completed" : "";
      remarks = String(row[7] || "");
      calStatus = String(row[8] || "") === "Not Completed" ? "not_completed" : String(row[8] || "") === "Completed" ? "completed" : "";
      calRemarks = String(row[9] || "");
      grievance = String(row[10] || "");
      actYears = {
        y1: { status: status, remarks: remarks },
        y2: { status: status, remarks: remarks },
        y3: { status: status, remarks: remarks }
      };
    }

    grouped[key].clients.push({
      name: clientName,
      status: status,
      remarks: remarks,
      activityYears: actYears,
      calendarStatus: calStatus,
      calendarRemarks: calRemarks,
      grievance: grievance
    });
  }

  const reports = Object.keys(grouped).map(function (k) { return grouped[k]; });
  return { ok: true, faculties: faculties, reports: reports, trainingDetails: trainingDetails, collegeVisits: collegeVisits };
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || "getAll";
    if (action === "init") {
      initSheets_();
      return jsonResponse_(readAllData_());
    }
    if (action === "getAll") {
      return jsonResponse_(readAllData_());
    }
    return jsonResponse_({ ok: false, error: "Unknown GET action: " + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

function deleteMatchingRows_(sheet, matchFn) {
  const values = sheet.getDataRange().getValues();
  for (let r = values.length; r >= 2; r--) {
    if (matchFn(values[r - 1])) {
      sheet.deleteRow(r);
    }
  }
}

function formatStatusLabel_(status) {
  if (status === "completed") return "Completed";
  if (status === "not_completed") return "Not Completed";
  return "Not Marked";
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const raw = (e && e.postData && e.postData.contents) || "{}";
    const body = JSON.parse(raw);
    const action = body.action;
    const { subSheet, facSheet, trainSheet } = initSheets_();

    if (action === "createFaculty") {
      const f = body.faculty;
      if (!f || !f.username) {
        return jsonResponse_({ ok: false, error: "Missing faculty payload" });
      }
      // Update existing if same id, else append
      deleteMatchingRows_(facSheet, function (row) {
        return String(row[0]) === String(f.id);
      });
      facSheet.appendRow([
        f.id,
        f.name,
        f.department,
        f.username,
        f.password,
        (f.clients || []).join(", "),
        new Date().toISOString()
      ]);
      return jsonResponse_({ ok: true });
    }

    if (action === "updateFacultyClients") {
      const facultyId = String(body.facultyId || "");
      const clients = body.clients || [];
      const values = facSheet.getDataRange().getValues();
      for (let i = 1; i < values.length; i++) {
        if (String(values[i][0]) === facultyId) {
          facSheet.getRange(i + 1, 6).setValue(clients.join(", "));
          break;
        }
      }
      return jsonResponse_({ ok: true });
    }

    if (action === "deleteFaculty") {
      const facultyId = String(body.facultyId || "");
      deleteMatchingRows_(facSheet, function (row) {
        return String(row[0]) === facultyId;
      });
      deleteMatchingRows_(subSheet, function (row) {
        return String(row[2]) === facultyId;
      });
      return jsonResponse_({ ok: true });
    }

    if (action === "saveReport") {
      const r = body.report;
      const fac = body.faculty || {};
      if (!r || !r.facultyId || !r.date || !Array.isArray(r.clients)) {
        return jsonResponse_({ ok: false, error: "Missing report payload" });
      }

      // Replace any previous rows for this faculty + date so updates stay clean
      deleteMatchingRows_(subSheet, function (row) {
        const rowDate = row[1] instanceof Date
          ? Utilities.formatDate(row[1], Session.getScriptTimeZone(), "yyyy-MM-dd")
          : String(row[1] || "");
        return String(row[2]) === String(r.facultyId) && rowDate === String(r.date);
      });

      const rowsToAdd = r.clients.map(function (c) {
        const y1 = (c.activityYears && c.activityYears.y1) || {};
        const y2 = (c.activityYears && c.activityYears.y2) || {};
        const y3 = (c.activityYears && c.activityYears.y3) || {};

        return [
          r.id,
          r.date,
          r.facultyId,
          fac.name || "",
          fac.department || "",
          c.name,
          formatStatusLabel_(y1.status || c.status),
          y1.remarks || c.remarks || "",
          formatStatusLabel_(y2.status || c.status),
          y2.remarks || c.remarks || "",
          formatStatusLabel_(y3.status || c.status),
          y3.remarks || c.remarks || "",
          formatStatusLabel_(c.calendarStatus),
          c.calendarRemarks || "",
          c.grievance || "",
          r.updatedAt || new Date().toISOString()
        ];
      });

      if (rowsToAdd.length > 0) {
        const startRow = subSheet.getLastRow() + 1;
        subSheet.getRange(startRow, 2, rowsToAdd.length, 1).setNumberFormat("@");
        subSheet.getRange(startRow, 1, rowsToAdd.length, SUBMISSIONS_HEADERS.length).setValues(rowsToAdd);
      }

      return jsonResponse_({ ok: true });
    }

    if (action === "saveTrainingRow") {
      const row = body.trainingRow;
      if (!row || !row.collegeName) {
        return jsonResponse_({ ok: false, error: "Missing training row data" });
      }

      deleteMatchingRows_(trainSheet, function (r) {
        return String(r[0]) === String(row.id);
      });

      trainSheet.appendRow([
        row.id,
        row.trainingType || "online",
        row.duration || "",
        row.startDate || "",
        row.endDate || "",
        row.time || "",
        row.collegeName || "",
        row.year || "",
        row.training || "",
        row.strength || "",
        row.trainer || "",
        row.createdAt || new Date().toISOString()
      ]);
      return jsonResponse_({ ok: true });
    }

    if (action === "deleteTrainingRow") {
      const id = String(body.id || "");
      deleteMatchingRows_(trainSheet, function (r) {
        return String(r[0]) === id;
      });
      return jsonResponse_({ ok: true });
    }

    if (action === "bulkDeleteTrainingRows") {
      const ids = Array.isArray(body.ids) ? body.ids.map(String) : [];
      const idSet = {};
      ids.forEach(function (id) { idSet[id] = true; });
      deleteMatchingRows_(trainSheet, function (r) {
        return Boolean(idSet[String(r[0])]);
      });
      return jsonResponse_({ ok: true });
    }

    if (action === "bulkSaveTrainingRows") {
      const rows = body.rows || [];
      const replaceAll = Boolean(body.replaceAll);
      if (replaceAll) {
        const lastRow = trainSheet.getLastRow();
        if (lastRow > 1) {
          trainSheet.deleteRows(2, lastRow - 1);
        }
      }

      const rowsToAdd = rows.map(function (row) {
        return [
          row.id || ("tr-" + Date.now() + "-" + Math.random().toString(36).substr(2, 4)),
          row.trainingType || "online",
          row.duration || "",
          row.startDate || "",
          row.endDate || "",
          row.time || "",
          row.collegeName || "",
          row.year || "",
          row.training || "",
          row.strength || "",
          row.trainer || "",
          row.createdAt || new Date().toISOString()
        ];
      });

      if (rowsToAdd.length > 0) {
        const startRow = trainSheet.getLastRow() + 1;
        trainSheet.getRange(startRow, 1, rowsToAdd.length, TRAINING_HEADERS.length).setValues(rowsToAdd);
      }
      return jsonResponse_({ ok: true, count: rowsToAdd.length });
    }

    if (action === "saveVisitRow") {
      const row = body.visitRow;
      if (!row || !row.collegeName) {
        return jsonResponse_({ ok: false, error: "Missing visit row data" });
      }

      deleteMatchingRows_(visitSheet, function (r) {
        return String(r[0]) === String(row.id);
      });

      visitSheet.appendRow([
        row.id,
        row.visitType || "our_faculty",
        row.startDate || "",
        row.endDate || "",
        row.duration || "",
        row.collegeName || "",
        row.training || "",
        row.strength || "",
        row.details || "",
        row.createdAt || new Date().toISOString()
      ]);
      return jsonResponse_({ ok: true });
    }

    if (action === "deleteVisitRow") {
      const id = String(body.id || "");
      deleteMatchingRows_(visitSheet, function (r) {
        return String(r[0]) === id;
      });
      return jsonResponse_({ ok: true });
    }

    if (action === "bulkDeleteVisitRows") {
      const ids = Array.isArray(body.ids) ? body.ids.map(String) : [];
      const idSet = {};
      ids.forEach(function (id) { idSet[id] = true; });
      deleteMatchingRows_(visitSheet, function (r) {
        return Boolean(idSet[String(r[0])]);
      });
      return jsonResponse_({ ok: true });
    }

    if (action === "bulkSaveVisitRows") {
      const rows = body.rows || [];
      const replaceAll = Boolean(body.replaceAll);
      if (replaceAll) {
        const lastRow = visitSheet.getLastRow();
        if (lastRow > 1) {
          visitSheet.deleteRows(2, lastRow - 1);
        }
      }

      const rowsToAdd = rows.map(function (row) {
        return [
          row.id || ("vis-" + Date.now() + "-" + Math.random().toString(36).substr(2, 4)),
          row.visitType || "our_faculty",
          row.startDate || "",
          row.endDate || "",
          row.duration || "",
          row.collegeName || "",
          row.training || "",
          row.strength || "",
          row.details || "",
          row.createdAt || new Date().toISOString()
        ];
      });

      if (rowsToAdd.length > 0) {
        const startRow = visitSheet.getLastRow() + 1;
        visitSheet.getRange(startRow, 1, rowsToAdd.length, VISITS_HEADERS.length).setValues(rowsToAdd);
      }
      return jsonResponse_({ ok: true, count: rowsToAdd.length });
    }

    if (action === "saveGrievanceResolution") {
      const res = body.resolution;
      if (!res || !res.clientName || !res.reportDate) {
        return jsonResponse_({ ok: false, error: "Missing grievance resolution data" });
      }

      deleteMatchingRows_(grievSheet, function (r) {
        return String(r[0]) === String(res.id) ||
          (String(r[1]) === String(res.clientName) && String(r[2]) === String(res.reportDate));
      });

      grievSheet.appendRow([
        res.id,
        res.clientName,
        res.reportDate,
        res.status || "not_solved",
        res.remarks || "",
        res.updatedBy || "",
        res.updatedAt || new Date().toISOString()
      ]);
      return jsonResponse_({ ok: true });
    }

    return jsonResponse_({ ok: false, error: "Unknown POST action: " + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
