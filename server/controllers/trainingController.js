const { pool } = require("../config/db");
const {
  DRIVE_META_SELECT,
  ensureDefaultClientFolders,
  syncToGoogleSheet,
  safeJsonParse,
  countMarkedStudents,
  createNotification,
} = require("../utils/helpers");

// 5. TRAINING DETAILS: BULK SAVE (Excel Import)

// 6. TRAINING DETAILS: DELETE & BULK DELETE






// 11. COLLEGE TRAINING MAPPINGS: ADD / BULK ADD / UPDATE / DELETE


// Set / Sync complete list of mapped trainings for a college



// 10. TRAINERS MANAGEMENT (Add, Edit, Delete Trainers with Expertise)







async function postTraining(req, res) {
  const { trainingRow } = req.body;
  if (!trainingRow || !trainingRow.collegeName) {
    return res.status(400).json({ ok: false, error: "Missing training row" });
  }

  try {
    const rowId = trainingRow.id || `tr-${Date.now()}`;
    const [existingTrainingRows] = await pool.query(
      "SELECT attendance, extension_requests AS extensionRequests FROM training_details WHERE id = ? LIMIT 1",
      [rowId]
    ).catch(() => [[]]);
    const prevTraining = existingTrainingRows && existingTrainingRows[0] ? existingTrainingRows[0] : null;

    const attendanceVal = typeof trainingRow.attendance === 'object' && trainingRow.attendance !== null
      ? JSON.stringify(trainingRow.attendance)
      : (trainingRow.attendance || null);

    const extensionReqsVal = trainingRow.extensionRequests
      ? (typeof trainingRow.extensionRequests === 'object' ? JSON.stringify(trainingRow.extensionRequests) : trainingRow.extensionRequests)
      : null;

    const timingHistVal = trainingRow.timingHistory
      ? (typeof trainingRow.timingHistory === 'object' ? JSON.stringify(trainingRow.timingHistory) : trainingRow.timingHistory)
      : null;

    await pool.query(
      `INSERT INTO training_details (id, training_type, duration, start_date, end_date, time, college_name, year, sem, training, strength, trainer, attendance, assigned_ao_id, assigned_ao_name, attendance_deadline_date, attendance_end_date, attendance_deadline_time, extension_requests, timing_history)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         training_type = VALUES(training_type),
         duration = VALUES(duration),
         start_date = VALUES(start_date),
         end_date = VALUES(end_date),
         time = VALUES(time),
         college_name = VALUES(college_name),
         year = VALUES(year),
         sem = VALUES(sem),
         training = VALUES(training),
         strength = VALUES(strength),
         trainer = VALUES(trainer),
         attendance = VALUES(attendance),
         assigned_ao_id = VALUES(assigned_ao_id),
         assigned_ao_name = VALUES(assigned_ao_name),
         attendance_deadline_date = VALUES(attendance_deadline_date),
         attendance_end_date = VALUES(attendance_end_date),
         attendance_deadline_time = VALUES(attendance_deadline_time),
         extension_requests = VALUES(extension_requests),
         timing_history = VALUES(timing_history)`,
      [
        rowId,
        trainingRow.trainingType || "online",
        trainingRow.duration || "",
        trainingRow.startDate || "",
        trainingRow.endDate || "",
        trainingRow.time || "",
        trainingRow.collegeName || "",
        trainingRow.year || "",
        trainingRow.sem || "",
        trainingRow.training || "",
        trainingRow.strength || "",
        trainingRow.trainer || "",
        attendanceVal,
        trainingRow.assignedAoId || "",
        trainingRow.assignedAoName || "",
        trainingRow.attendanceDeadlineDate || "",
        trainingRow.attendanceEndDate || "",
        trainingRow.attendanceDeadlineTime || "",
        extensionReqsVal,
        timingHistVal
      ]
    );

    // 1) Notify Admin & Co-ordinator when attendance is marked/updated
    const prevAttStr = prevTraining && prevTraining.attendance
      ? (typeof prevTraining.attendance === 'string' ? prevTraining.attendance : JSON.stringify(prevTraining.attendance))
      : '';
    const nextCount = countMarkedStudents(attendanceVal);
    if (attendanceVal && attendanceVal !== prevAttStr && nextCount > 0) {
      const actor = trainingRow.updatedBy || trainingRow.assignedAoName || "Marking Officer";
      await createNotification({
        type: "attendance",
        title: `Attendance Marked — ${trainingRow.collegeName}`,
        message: `${trainingRow.training || "Training"} (${trainingRow.year || "Batch"}) • ${nextCount} student(s) marked present by ${actor}`,
        targetRoles: "admin,coordinator",
        collegeName: trainingRow.collegeName || "",
        linkPanel: "mark-attendance",
        actorName: actor
      });
    }

    // 2) Notify on Extension Requests (AO -> Admin & Co-ordinator) and Extension Approvals/Rejections (Admin/Co-ordinator -> AO)
    const prevReqs = safeJsonParse(prevTraining?.extensionRequests, []);
    const nextReqs = safeJsonParse(extensionReqsVal, []);
    if (Array.isArray(nextReqs)) {
      for (const reqItem of nextReqs) {
        const prevItem = Array.isArray(prevReqs) ? prevReqs.find((p) => p.id === reqItem.id) : null;
        if (reqItem.status === "pending" && (!prevItem || prevItem.status !== "pending")) {
          const reqName = reqItem.requestedByName || reqItem.requestedBy || "Marking Officer";
          const dayInfo = reqItem.daySummary
            ? ` for ${reqItem.daySummary}`
            : reqItem.targetDate === "ALL"
            ? ` for ${reqItem.dayLabel || "All Frozen Days"}`
            : reqItem.dayLabel && reqItem.targetDate
            ? ` for ${reqItem.dayLabel} (${reqItem.targetDate})`
            : (reqItem.targetDate ? ` for ${reqItem.targetDate}` : "");
          await createNotification({
            id: `ext_req_${reqItem.id}`,
            type: "extension_request",
            title: `Extension Requested — ${trainingRow.collegeName}`,
            message: `${reqName} requested attendance extension for ${trainingRow.training || "Training"}${dayInfo}${reqItem.proposedTiming ? ` (${reqItem.proposedTiming})` : ""}`,
            targetRoles: "admin,coordinator",
            collegeName: trainingRow.collegeName || "",
            linkPanel: "mark-attendance",
            actorName: reqName
          });
        } else if (
          (reqItem.status === "accepted" || reqItem.status === "rejected") &&
          (!prevItem || prevItem.status !== reqItem.status)
        ) {
          const approved = reqItem.status === "accepted";
          const reviewer = reqItem.reviewedBy || "Co-ordinator";
          const dayInfo = reqItem.daySummary
            ? ` (${reqItem.daySummary})`
            : reqItem.targetDate === "ALL"
            ? ` (${reqItem.dayLabel || "All Frozen Days"})`
            : reqItem.dayLabel && reqItem.targetDate
            ? ` (${reqItem.dayLabel} • ${reqItem.targetDate})`
            : (reqItem.targetDate ? ` (${reqItem.targetDate})` : "");
          await createNotification({
            id: `ext_dec_${reqItem.id}_${reqItem.status}`,
            type: approved ? "extension_approved" : "extension_rejected",
            title: `${approved ? "Extension Approved" : "Extension Rejected"} — ${trainingRow.collegeName}`,
            message: approved
              ? `${trainingRow.training || "Training"}${dayInfo}: New timing assigned (${reqItem.newTiming || trainingRow.attendanceDeadlineTime || "Extended"}${reqItem.extendedDate ? ` on ${reqItem.extendedDate}` : ""}) by ${reviewer}`
              : `${trainingRow.training || "Training"}${dayInfo}: Extension request rejected by ${reviewer}`,
            targetRoles: "ao",
            targetUserId: reqItem.requestedBy || trainingRow.assignedAoId || "",
            collegeName: trainingRow.collegeName || "",
            linkPanel: "mark-attendance",
            actorName: reviewer
          });
        }
      }
    }

    // Parallel sync to Google Sheet
    syncToGoogleSheet({ action: "saveTrainingRow", trainingRow });

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postTrainingBulk(req, res) {
  const { rows } = req.body;
  if (!Array.isArray(rows) || rows.length === 0) {
    return res.json({ ok: true, count: 0 });
  }

  try {
    const values = rows.map((r) => [
      r.id || `tr-import-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      r.trainingType || "online",
      r.duration || "",
      r.startDate || "",
      r.endDate || "",
      r.time || "",
      r.collegeName || "",
      r.year || "",
      r.sem || "",
      r.training || "",
      r.strength || "",
      r.trainer || ""
    ]);

    await pool.query(
      `INSERT INTO training_details (id, training_type, duration, start_date, end_date, time, college_name, year, sem, training, strength, trainer)
       VALUES ?
       ON DUPLICATE KEY UPDATE
         training_type = VALUES(training_type),
         duration = VALUES(duration),
         start_date = VALUES(start_date),
         end_date = VALUES(end_date),
         time = VALUES(time),
         college_name = VALUES(college_name),
         year = VALUES(year),
         sem = VALUES(sem),
         training = VALUES(training),
         strength = VALUES(strength),
         trainer = VALUES(trainer)`,
      [values]
    );

    // Parallel sync to Google Sheet
    syncToGoogleSheet({ action: "bulkSaveTrainingRows", rows });

    res.json({ ok: true, count: rows.length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function deleteTrainingId(req, res) {
  const { id } = req.params;
  try {
    await pool.query("DELETE FROM training_details WHERE id = ?", [id]);
    syncToGoogleSheet({ action: "deleteTrainingRow", id });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postTrainingBulkDelete(req, res) {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.json({ ok: true, count: 0 });
  }
  try {
    await pool.query("DELETE FROM training_details WHERE id IN (?)", [ids]);
    syncToGoogleSheet({ action: "bulkDeleteTrainingRows", ids });
    res.json({ ok: true, count: ids.length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postTrainingPrograms(req, res) {
  const { name, syllabusName, syllabusUrl } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ ok: false, error: "Training program name is required" });
  }
  try {
    await pool.query(
      "INSERT INTO training_programs (name, syllabus_name, syllabus_url) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE syllabus_name = VALUES(syllabus_name), syllabus_url = VALUES(syllabus_url)",
      [name.trim(), syllabusName || null, syllabusUrl || null]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function putTrainingProgramsId(req, res) {
  const { id } = req.params;
  const { name, syllabusName, syllabusUrl } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ ok: false, error: "Training program name is required" });
  }
  try {
    // Get old name first to cascade to college_trainings
    const [existing] = await pool.query("SELECT name FROM training_programs WHERE id = ?", [id]);
    const oldName = existing && existing[0] ? existing[0].name : null;

    if (syllabusName !== undefined && syllabusUrl !== undefined) {
      await pool.query(
        "UPDATE training_programs SET name = ?, syllabus_name = ?, syllabus_url = ? WHERE id = ?",
        [name.trim(), syllabusName || null, syllabusUrl || null, id]
      );
    } else {
      await pool.query("UPDATE training_programs SET name = ? WHERE id = ?", [name.trim(), id]);
    }

    if (oldName && oldName !== name.trim()) {
      await pool.query("UPDATE college_trainings SET training_name = ? WHERE training_name = ?", [name.trim(), oldName]).catch(() => {});
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function deleteTrainingProgramsId(req, res) {
  const { id } = req.params;
  try {
    const [existing] = await pool.query("SELECT name FROM training_programs WHERE id = ?", [id]);
    const oldName = existing && existing[0] ? existing[0].name : null;

    await pool.query("DELETE FROM training_programs WHERE id = ?", [id]);
    if (oldName) {
      await pool.query("DELETE FROM college_trainings WHERE training_name = ?", [oldName]).catch(() => {});
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postCollegeTrainings(req, res) {
  const { collegeName, trainingName } = req.body;
  if (!collegeName || !trainingName) {
    return res.status(400).json({ ok: false, error: "Both collegeName and trainingName are required" });
  }
  try {
    await pool.query(
      "INSERT IGNORE INTO college_trainings (college_name, training_name) VALUES (?, ?)",
      [collegeName.trim(), trainingName.trim()]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postCollegeTrainingsBulk(req, res) {
  const { collegeName, trainingNames } = req.body;
  if (!collegeName || !Array.isArray(trainingNames) || trainingNames.length === 0) {
    return res.status(400).json({ ok: false, error: "collegeName and trainingNames array required" });
  }
  try {
    const values = trainingNames.map((tName) => [collegeName.trim(), tName.trim()]);
    await pool.query(
      "INSERT IGNORE INTO college_trainings (college_name, training_name) VALUES ?",
      [values]
    );
    res.json({ ok: true, count: values.length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postCollegeTrainingsSync(req, res) {
  const { collegeName, trainingNames } = req.body;
  if (!collegeName || !Array.isArray(trainingNames)) {
    return res.status(400).json({ ok: false, error: "collegeName and trainingNames array required" });
  }
  try {
    await pool.query("DELETE FROM college_trainings WHERE college_name = ?", [collegeName.trim()]);
    if (trainingNames.length > 0) {
      const values = trainingNames.map((tName) => [collegeName.trim(), tName.trim()]);
      await pool.query(
        "INSERT IGNORE INTO college_trainings (college_name, training_name) VALUES ?",
        [values]
      );
    }
    res.json({ ok: true, collegeName, count: trainingNames.length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function putCollegeTrainingsId(req, res) {
  const { id } = req.params;
  const { collegeName, trainingName } = req.body;
  if (!collegeName || !trainingName) {
    return res.status(400).json({ ok: false, error: "Both collegeName and trainingName are required" });
  }
  try {
    await pool.query(
      "UPDATE college_trainings SET college_name = ?, training_name = ? WHERE id = ?",
      [collegeName.trim(), trainingName.trim(), id]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function deleteCollegeTrainingsId(req, res) {
  const { id } = req.params;
  try {
    await pool.query("DELETE FROM college_trainings WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postTrainers(req, res) {
  const { name, expertise } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ ok: false, error: "Trainer name is required" });
  }
  try {
    await pool.query(
      "INSERT INTO trainers (name, expertise) VALUES (?, ?) ON DUPLICATE KEY UPDATE expertise = VALUES(expertise)",
      [name.trim(), (expertise || "").trim()]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function putTrainersId(req, res) {
  const { id } = req.params;
  const { name, expertise } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ ok: false, error: "Trainer name is required" });
  }
  try {
    await pool.query(
      "UPDATE trainers SET name = ?, expertise = ? WHERE id = ?",
      [name.trim(), (expertise || "").trim(), id]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function deleteTrainersId(req, res) {
  const { id } = req.params;
  try {
    await pool.query("DELETE FROM trainers WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function getTrainingSchedule(req, res) {
  try {
    const clientName = req.query.clientName ? req.query.clientName.trim() : '';
    let query = "SELECT id, client_name AS clientName, title, content, updated_by AS updatedBy, updated_at AS updatedAt FROM training_schedule";
    let params = [];
    if (clientName) {
      query += " WHERE client_name = ? OR id = ? LIMIT 1";
      params = [clientName, `schedule-${clientName}`];
    }
    const [rows] = await pool.query(query, params);
    if (clientName) {
      if (rows && rows.length > 0) {
        res.json({ ok: true, schedule: rows[0] });
      } else {
        res.json({ ok: true, schedule: { id: `schedule-${clientName}`, clientName, title: `${clientName} Training Schedule`, content: '', updatedBy: '', updatedAt: null } });
      }
    } else {
      res.json({ ok: true, schedules: rows || [] });
    }
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postTrainingSchedule(req, res) {
  const { id, clientName, title, content, updatedBy } = req.body;
  try {
    const cName = (clientName || '').trim();
    const docId = id || (cName ? `schedule-${cName}` : 'default');
    const docTitle = (title || (cName ? `${cName} Training Schedule` : 'Training Schedule')).trim();
    const docContent = content !== undefined ? content : '';
    const docUpdatedBy = (updatedBy || '').trim();

    await pool.query(
      `INSERT INTO training_schedule (id, client_name, title, content, updated_by)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         client_name = VALUES(client_name),
         title = VALUES(title),
         content = VALUES(content),
         updated_by = VALUES(updated_by)`,
      [docId, cName, docTitle, docContent, docUpdatedBy]
    );

    res.json({
      ok: true,
      schedule: {
        id: docId,
        clientName: cName,
        title: docTitle,
        content: docContent,
        updatedBy: docUpdatedBy,
        updatedAt: new Date().toISOString()
      }
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

module.exports = {
  postTraining,
  postTrainingBulk,
  deleteTrainingId,
  postTrainingBulkDelete,
  postTrainingPrograms,
  putTrainingProgramsId,
  deleteTrainingProgramsId,
  postCollegeTrainings,
  postCollegeTrainingsBulk,
  postCollegeTrainingsSync,
  putCollegeTrainingsId,
  deleteCollegeTrainingsId,
  postTrainers,
  putTrainersId,
  deleteTrainersId,
  getTrainingSchedule,
  postTrainingSchedule,
};
