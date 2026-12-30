const { pool } = require("../config/db");
const {
  DRIVE_META_SELECT,
  ensureDefaultClientFolders,
  safeJsonParse,
  countMarkedStudents,
  createNotification,
} = require("../utils/helpers");

// 2. SAVE OR UPDATE REPORT (Dual Save: MySQL + Google Sheet)






async function getAll(req, res) {
  try {
    const [users] = await pool.query("SELECT id, role, name, first_name AS firstName, last_name AS lastName, username, email, phone, department, dob, gender, avatar, clients FROM users");
    const [clientsRows] = await pool.query("SELECT name FROM clients ORDER BY name ASC");
    const [trainingProgramsRows] = await pool.query("SELECT id, name, syllabus_name AS syllabusName, syllabus_url AS syllabusUrl FROM training_programs ORDER BY name ASC").catch(() => [[]]);
    const [collegeTrainingsRows] = await pool.query("SELECT id, college_name AS collegeName, training_name AS trainingName FROM college_trainings ORDER BY training_name ASC").catch(() => [[]]);
    const [trainersRows] = await pool.query("SELECT id, name, expertise, created_at AS createdAt FROM trainers ORDER BY name ASC").catch(() => [[]]);
    const [studentsRows] = await pool.query("SELECT id, college_name AS collegeName, year, sem, batch, status, department, register_no AS registerNo, student_name AS studentName, email, phone, created_at AS createdAt FROM students ORDER BY student_name ASC").catch(() => [[]]);
    const [studentPromotionRows] = await pool.query("SELECT id, college_name AS collegeName, mode, from_year AS fromYear, from_sem AS fromSem, to_year AS toYear, to_sem AS toSem, student_count AS studentCount, promoted_by AS promotedBy, notes, created_at AS createdAt FROM student_promotions ORDER BY created_at DESC LIMIT 100").catch(() => [[]]);
    const [studentBatchRows] = await pool.query("SELECT id, name, created_at AS createdAt FROM student_batches ORDER BY name ASC").catch(() => [[]]);
    const [training] = await pool.query("SELECT id, training_type AS trainingType, duration, start_date AS startDate, end_date AS endDate, time, college_name AS collegeName, year, sem, training, strength, trainer, attendance, assigned_ao_id AS assignedAoId, assigned_ao_name AS assignedAoName, attendance_deadline_date AS attendanceDeadlineDate, attendance_end_date AS attendanceEndDate, attendance_deadline_time AS attendanceDeadlineTime, extension_requests AS extensionRequests, timing_history AS timingHistory, created_at AS createdAt FROM training_details ORDER BY created_at DESC").catch(() => [[]]);
    const [visits] = await pool.query(`
      SELECT id, 'other_faculty' AS visitType, start_date AS startDate, end_date AS endDate, duration, college_name AS collegeName, training, strength, details, document_name AS documentName, document_url AS documentUrl, created_at AS createdAt FROM inbound_visits
      UNION ALL
      SELECT id, 'our_faculty' AS visitType, start_date AS startDate, end_date AS endDate, duration, college_name AS collegeName, training, strength, details, document_name AS documentName, document_url AS documentUrl, created_at AS createdAt FROM outbound_visits
      ORDER BY createdAt DESC
    `);
    const [resolutions] = await pool.query("SELECT id, report_id AS reportId, client_name AS clientName, report_date AS reportDate, status, remarks, updated_by AS updatedBy, updated_at AS updatedAt FROM grievance_resolutions").catch(() => [[]]);
    const [scheduleRows] = await pool.query("SELECT id, client_name AS clientName, title, content, updated_by AS updatedBy, updated_at AS updatedAt FROM training_schedule").catch(() => [[]]);
    const [visitNotesRows] = await pool.query("SELECT id, client_name AS clientName, title, content, documents, updated_by AS updatedBy, updated_at AS updatedAt FROM visit_id").catch(() => [[]]);
    const [visitDriveRows] = await pool.query(
      `SELECT id, item_type AS itemType, parent_id AS parentId, name, college_name AS collegeName, hint, color, mime_type AS mimeType, file_size AS fileSize, content,
       (file_url IS NOT NULL AND file_url != '') AS hasFile,
       CASE WHEN item_type = 'link' THEN file_url ELSE NULL END AS fileUrl,
       created_by AS createdBy, updated_by AS updatedBy, created_at AS createdAt, updated_at AS updatedAt
       FROM visit_drive_items
       ORDER BY (item_type = 'folder') DESC, updated_at DESC, name ASC`
    ).catch(() => [[]]);
    const [notificationRows] = await pool.query(
      `SELECT id, type, title, message, target_roles AS targetRoles, target_user_id AS targetUserId,
       college_name AS collegeName, link_panel AS linkPanel, link_subtab AS linkSubtab,
       actor_name AS actorName, read_by AS readBy, created_at AS createdAt
       FROM notifications
       ORDER BY created_at DESC
       LIMIT 100`
    ).catch(() => [[]]);

    const [reports] = await pool.query("SELECT id, faculty_id AS facultyId, DATE_FORMAT(report_date, '%Y-%m-%d') AS date, updated_at AS updatedAt FROM acg_entry ORDER BY report_date DESC");
    const [clientItems] = await pool.query("SELECT report_id, client_name, act_y1_status, act_y1_remarks, act_y2_status, act_y2_remarks, act_y3_status, act_y3_remarks, act_y4_status, act_y4_remarks, calendar_status, calendar_remarks, grievance_status, grievance FROM acg_details").catch(() => {
      return pool.query("SELECT report_id, client_name, act_y1_status, act_y1_remarks, act_y2_status, act_y2_remarks, act_y3_status, act_y3_remarks, calendar_status, calendar_remarks, grievance_status, grievance FROM acg_details");
    });
    const [rolePermRows] = await pool.query("SELECT role, pages FROM role_permissions").catch(() => [[]]);
    const [navigatorRows] = await pool.query(
      "SELECT id, title, columns_json AS columnsJson, rows_json AS rowsJson, sort_order AS sortOrder, updated_by AS updatedBy, updated_at AS updatedAt FROM easy_navigator_tables ORDER BY sort_order ASC, id ASC"
    ).catch(() => [[]]);
    const navigatorTables = (navigatorRows || []).map((t) => {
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
    const rolePermissions = {};
    (rolePermRows || []).forEach((rp) => {
      try {
        rolePermissions[rp.role] = typeof rp.pages === 'string' ? JSON.parse(rp.pages) : rp.pages;
      } catch (e) {
        rolePermissions[rp.role] = [];
      }
    });

    const reportsMap = {};
    reports.forEach((r) => {
      reportsMap[r.id] = {
        id: r.id,
        facultyId: r.facultyId,
        date: r.date,
        updatedAt: r.updatedAt,
        clients: []
      };
    });

    clientItems.forEach((c) => {
      if (reportsMap[c.report_id]) {
        reportsMap[c.report_id].clients.push({
          name: c.client_name,
          activityYears: {
            y1: { status: c.act_y1_status || "", remarks: c.act_y1_remarks || "" },
            y2: { status: c.act_y2_status || "", remarks: c.act_y2_remarks || "" },
            y3: { status: c.act_y3_status || "", remarks: c.act_y3_remarks || "" },
            y4: { status: c.act_y4_status || "", remarks: c.act_y4_remarks || "" }
          },
          calendarStatus: c.calendar_status || "",
          calendarRemarks: c.calendar_remarks || "",
          grievanceStatus: c.grievance_status || "",
          grievance: c.grievance || ""
        });
      }
    });

    res.json({
      ok: true,
      users: users.map((u) => ({
        ...u,
        clients: (u.clients || "").split(",").map((s) => s.trim()).filter(Boolean)
      })),
      customClients: clientsRows.map((c) => c.name),
      trainingPrograms: (trainingProgramsRows || []).map((t) => ({
        id: t.id,
        name: t.name,
        syllabusName: t.syllabusName || null,
        syllabusUrl: t.syllabusUrl || null
      })),
      collegeTrainings: collegeTrainingsRows || [],
      trainers: (trainersRows || []).map((tr) => ({ id: tr.id, name: tr.name, expertise: tr.expertise || '' })),
      students: studentsRows || [],
      studentPromotions: studentPromotionRows || [],
      studentBatches: studentBatchRows || [],
      reports: Object.values(reportsMap),
      trainingDetails: training,
      collegeVisits: visits,
      grievanceResolutions: resolutions,
      trainingSchedules: scheduleRows || [],
      trainingSchedule: scheduleRows && scheduleRows[0] ? scheduleRows[0] : { id: 'default', clientName: '', title: 'Training Schedule', content: '', updatedBy: '', updatedAt: null },
      visitNotesList: visitNotesRows || [],
      visitDriveItems: visitDriveRows || [],
      notifications: notificationRows || [],
      navigatorTables,
      rolePermissions: Object.keys(rolePermissions).length > 0 ? rolePermissions : {
        admin: [
          'dashboard', 'dashboard_acg', 'dashboard_training',
          'acg', 'acg_log', 'acg_submissions', 'acg_grievance',
          'training', 'training_schedule', 'training_online', 'training_offline', 'training_mark', 'training_summary',
          'visits', 'visits_inbound', 'visits_outbound', 'visits_notes',
          'navigator',
          'master-filter',
          'users'
        ],
        coordinator: [
          'dashboard', 'dashboard_acg', 'dashboard_training',
          'acg', 'acg_log', 'acg_submissions', 'acg_grievance',
          'training', 'training_schedule', 'training_online', 'training_offline', 'training_mark', 'training_summary',
          'visits', 'visits_inbound', 'visits_outbound', 'visits_notes',
          'navigator',
          'master-filter'
        ],
        trainer: [
          'dashboard', 'dashboard_training',
          'training', 'training_online', 'training_offline', 'training_mark'
        ],
        ao: [
          'training', 'training_mark'
        ]
      }
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postReports(req, res) {
  const { report, faculty } = req.body;
  if (!report || !report.facultyId || !report.date) {
    return res.status(400).json({ ok: false, error: "Missing report payload" });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const reportDate = (report.date || "").toString().slice(0, 10);

    // Check if a report already exists for this ID or for this faculty & date
    const [existingReports] = await conn.query(
      "SELECT id FROM acg_entry WHERE id = ? OR (faculty_id = ? AND DATE(report_date) = DATE(?)) LIMIT 1",
      [report.id || "", report.facultyId, reportDate]
    );

    let actualReportId;
    if (existingReports.length > 0) {
      actualReportId = existingReports[0].id;
      await conn.query(
        "UPDATE acg_entry SET report_date = ?, updated_at = NOW() WHERE id = ?",
        [reportDate, actualReportId]
      );
    } else {
      actualReportId = report.id || `r-${Date.now()}`;
      await conn.query(
        "INSERT INTO acg_entry (id, faculty_id, report_date, updated_at) VALUES (?, ?, ?, NOW())",
        [actualReportId, report.facultyId, reportDate]
      );
    }

    // Delete existing client items for this report in MySQL
    await conn.query("DELETE FROM acg_details WHERE report_id = ?", [actualReportId]);

    // Insert updated client items into MySQL
    if (Array.isArray(report.clients) && report.clients.length > 0) {
      const values = report.clients.map((c) => {
        const y1 = (c.activityYears && c.activityYears.y1) || {};
        const y2 = (c.activityYears && c.activityYears.y2) || {};
        const y3 = (c.activityYears && c.activityYears.y3) || {};
        const y4 = (c.activityYears && c.activityYears.y4) || {};
        return [
          actualReportId,
          c.name,
          y1.status || "",
          y1.remarks || "",
          y2.status || "",
          y2.remarks || "",
          y3.status || "",
          y3.remarks || "",
          y4.status || "",
          y4.remarks || "",
          c.calendarStatus || "",
          c.calendarRemarks || "",
          c.grievanceStatus || "",
          c.grievance || ""
        ];
      });

      await conn.query(
        `INSERT INTO acg_details (
          report_id, client_name,
          act_y1_status, act_y1_remarks,
          act_y2_status, act_y2_remarks,
          act_y3_status, act_y3_remarks,
          act_y4_status, act_y4_remarks,
          calendar_status, calendar_remarks,
          grievance_status, grievance
        ) VALUES ?`,
        [values]
      ).catch(async () => {
        // Fallback for earlier schema if act_y4 not yet populated
        const fallbackValues = report.clients.map((c) => {
          const y1 = (c.activityYears && c.activityYears.y1) || {};
          const y2 = (c.activityYears && c.activityYears.y2) || {};
          const y3 = (c.activityYears && c.activityYears.y3) || {};
          return [
            actualReportId,
            c.name,
            y1.status || "",
            y1.remarks || "",
            y2.status || "",
            y2.remarks || "",
            y3.status || "",
            y3.remarks || "",
            c.calendarStatus || "",
            c.calendarRemarks || "",
            c.grievanceStatus || "",
            c.grievance || ""
          ];
        });
        return conn.query(
          `INSERT INTO acg_details (
            report_id, client_name,
            act_y1_status, act_y1_remarks,
            act_y2_status, act_y2_remarks,
            act_y3_status, act_y3_remarks,
            calendar_status, calendar_remarks,
            grievance_status, grievance
          ) VALUES ?`,
          [fallbackValues]
        );
      });
    }

    await conn.commit();

    // Notify Admin & Co-ordinator when a grievance is logged in this report
    if (Array.isArray(report.clients)) {
      const actor = (faculty && (faculty.name || faculty.username)) || report.facultyId || "Faculty";
      for (const c of report.clients) {
        const gText = (c.grievance || "").trim();
        if (gText || c.grievanceStatus === "yes") {
          await createNotification({
            id: `griev_${actualReportId}_${String(c.name || "").replace(/[^a-zA-Z0-9_-]/g, "_")}`,
            type: "grievance",
            title: `Grievance Logged — ${c.name}`,
            message: `${gText || "Grievance flagged"} (${reportDate}) • By ${actor}`,
            targetRoles: "admin,coordinator",
            collegeName: c.name || "",
            linkPanel: "acg",
            linkSubtab: "grievance",
            actorName: actor
          });
        }
      }
    }

    res.json({ ok: true, reportId: actualReportId });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    conn.release();
  }
}

async function postGrievancesResolve(req, res) {
  const { clientName, reportDate, status, remarks, updatedBy } = req.body;
  if (!clientName || !reportDate) {
    return res.status(400).json({ ok: false, error: "Missing clientName or reportDate" });
  }

  const id = `gr-${clientName.replace(/\s+/g, '_')}-${reportDate}`;
  try {
    await pool.query(
      `INSERT INTO grievance_resolutions (id, client_name, report_date, status, remarks, updated_by)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         status = VALUES(status),
         remarks = VALUES(remarks),
         updated_by = VALUES(updated_by),
         updated_at = NOW()`,
      [id, clientName, reportDate, status || "not_solved", remarks || "", updatedBy || ""]
    );

    res.json({ ok: true, id });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function deleteReport(req, res) {
  const { id } = req.params;
  if (!id) {
    return res.status(400).json({ ok: false, error: "Missing report id" });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query("DELETE FROM acg_details WHERE report_id = ?", [id]);
    const [result] = await conn.query("DELETE FROM acg_entry WHERE id = ?", [id]);
    await conn.commit();

    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, error: "Report not found" });
    }
    res.json({ ok: true });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    conn.release();
  }
}

async function deleteGrievance(req, res) {
  const { reportId, clientName, reportDate } = req.body || {};
  if (!reportId || !clientName) {
    return res.status(400).json({ ok: false, error: "Missing reportId or clientName" });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(
      "UPDATE acg_details SET grievance = '', grievance_status = '' WHERE report_id = ? AND client_name = ?",
      [reportId, clientName]
    );
    if (reportDate) {
      await conn.query(
        "DELETE FROM grievance_resolutions WHERE client_name = ? AND report_date = ?",
        [clientName, reportDate]
      );
    }
    await conn.commit();
    res.json({ ok: true });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    conn.release();
  }
}

async function bulkDeleteReports(req, res) {
  const { ids } = req.body || {};
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ ok: false, error: "No report ids provided" });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query("DELETE FROM acg_details WHERE report_id IN (?)", [ids]);
    const [result] = await conn.query("DELETE FROM acg_entry WHERE id IN (?)", [ids]);
    await conn.commit();
    res.json({ ok: true, deletedCount: result.affectedRows });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    conn.release();
  }
}

async function bulkDeleteGrievances(req, res) {
  const { items } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ ok: false, error: "No grievances provided" });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (const item of items) {
      if (!item?.reportId || !item?.clientName) continue;
      await conn.query(
        "UPDATE acg_details SET grievance = '', grievance_status = '' WHERE report_id = ? AND client_name = ?",
        [item.reportId, item.clientName]
      );
      if (item.reportDate) {
        await conn.query(
          "DELETE FROM grievance_resolutions WHERE client_name = ? AND report_date = ?",
          [item.clientName, item.reportDate]
        );
      }
    }
    await conn.commit();
    res.json({ ok: true });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    conn.release();
  }
}

async function postSyncTest(req, res) {
  res.json({ ok: true, message: "Google Sheet sync is disabled" });
}

module.exports = {
  getAll,
  postReports,
  deleteReport,
  bulkDeleteReports,
  postGrievancesResolve,
  deleteGrievance,
  bulkDeleteGrievances,
  postSyncTest,
};
