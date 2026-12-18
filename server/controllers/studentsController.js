const { pool } = require("../config/db");
const {
  DRIVE_META_SELECT,
  ensureDefaultClientFolders,
  syncToGoogleSheet,
  safeJsonParse,
  countMarkedStudents,
  createNotification,
} = require("../utils/helpers");

function defaultSemForYear(year) {
  const y = String(year || "").trim().toLowerCase();
  if (y === "first year" || y === "1st year" || y === "1") return "Sem 1";
  if (y === "second year" || y === "2nd year" || y === "2") return "Sem 3";
  if (y === "third year" || y === "3rd year" || y === "3") return "Sem 5";
  if (y === "fourth year" || y === "4th year" || y === "4") return "Sem 7";
  return "";
}

function normalizeAcademicYear(year) {
  const y = String(year || "").trim().toLowerCase();
  if (y === "first year" || y === "1st year" || y === "1") return "First Year";
  if (y === "second year" || y === "2nd year" || y === "2") return "Second Year";
  if (y === "third year" || y === "3rd year" || y === "3") return "Third Year";
  if (y === "fourth year" || y === "4th year" || y === "4") return "Fourth Year";
  return String(year || "").trim();
}

function getNextSemesterTarget(currentYear, currentSem) {
  const semOrder = [
    { year: "First Year", sem: "Sem 1" },
    { year: "First Year", sem: "Sem 2" },
    { year: "Second Year", sem: "Sem 3" },
    { year: "Second Year", sem: "Sem 4" },
    { year: "Third Year", sem: "Sem 5" },
    { year: "Third Year", sem: "Sem 6" },
    { year: "Fourth Year", sem: "Sem 7" },
    { year: "Fourth Year", sem: "Sem 8" }
  ];
  const cleanSem = String(currentSem || "").trim();
  const cleanYear = normalizeAcademicYear(currentYear);
  const idx = semOrder.findIndex(
    (s) => s.sem.toLowerCase() === cleanSem.toLowerCase()
  );
  if (idx >= 0) {
    if (idx + 1 < semOrder.length) {
      return { ...semOrder[idx + 1], status: "active" };
    }
    return { year: "Graduated", sem: "Completed", status: "graduated" };
  }
  const fallbackSem = defaultSemForYear(cleanYear);
  const fallbackIdx = semOrder.findIndex((s) => s.sem === fallbackSem);
  if (fallbackIdx >= 0 && fallbackIdx + 1 < semOrder.length) {
    return { ...semOrder[fallbackIdx + 1], status: "active" };
  }
  return { year: "Graduated", sem: "Completed", status: "graduated" };
}

function getNextYearTarget(currentYear, currentSem) {
  const cleanYear = normalizeAcademicYear(currentYear);
  const semNumMatch = String(currentSem || "").match(/\d+/);
  const isEvenSem = semNumMatch ? Number(semNumMatch[0]) % 2 === 0 : false;
  switch (cleanYear) {
    case "First Year":
      return { year: "Second Year", sem: isEvenSem ? "Sem 4" : "Sem 3", status: "active" };
    case "Second Year":
      return { year: "Third Year", sem: isEvenSem ? "Sem 6" : "Sem 5", status: "active" };
    case "Third Year":
      return { year: "Fourth Year", sem: isEvenSem ? "Sem 8" : "Sem 7", status: "active" };
    case "Fourth Year":
      return { year: "Graduated", sem: "Completed", status: "graduated" };
    default:
      return null;
  }
}

// 11. STUDENTS DIRECTORY: ADD, EDIT, DELETE, BULK ADD, PROMOTE (YEAR / SEM)







// Student Batches Endpoints





async function postStudents(req, res) {
  const { collegeName, year, sem, batch, status, department, registerNo, studentName, email, phone } = req.body;
  if (!collegeName || !year || !department || !studentName || !studentName.trim()) {
    return res.status(400).json({ ok: false, error: "College, Year, Department and Student Name are required" });
  }
  const cleanYear = normalizeAcademicYear(year);
  const cleanSem = (sem || "").trim() || defaultSemForYear(cleanYear);
  const cleanStatus = (status || "").trim() || (cleanYear === "Graduated" ? "graduated" : "active");
  try {
    const [result] = await pool.query(
      `INSERT INTO students (college_name, year, sem, batch, department, register_no, student_name, email, phone, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        collegeName.trim(),
        cleanYear,
        cleanSem,
        (batch || "").trim(),
        department.trim(),
        (registerNo || "").trim(),
        studentName.trim(),
        (email || "").trim(),
        (phone || "").trim(),
        cleanStatus
      ]
    );
    res.json({ ok: true, id: result.insertId });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postStudentsBulk(req, res) {
  const { students } = req.body;
  if (!Array.isArray(students) || students.length === 0) {
    return res.status(400).json({ ok: false, error: "Students array is required" });
  }
  try {
    const values = students
      .filter((s) => s.collegeName && s.year && s.department && s.studentName && s.studentName.trim())
      .map((s) => {
        const cleanYear = normalizeAcademicYear(s.year);
        const cleanSem = (s.sem || "").trim() || defaultSemForYear(cleanYear);
        const cleanStatus = (s.status || "").trim() || (cleanYear === "Graduated" ? "graduated" : "active");
        return [
          s.collegeName.trim(),
          cleanYear,
          cleanSem,
          (s.batch || "").trim(),
          s.department.trim(),
          (s.registerNo || "").trim(),
          s.studentName.trim(),
          (s.email || "").trim(),
          (s.phone || "").trim(),
          cleanStatus
        ];
      });

    if (values.length === 0) {
      return res.status(400).json({ ok: false, error: "No valid student rows provided" });
    }

    await pool.query(
      `INSERT INTO students (college_name, year, sem, batch, department, register_no, student_name, email, phone, status)
       VALUES ?`,
      [values]
    );
    res.json({ ok: true, count: values.length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postStudentsPromote(req, res) {
  const {
    collegeName = "ALL",
    mode = "semester", // 'semester' | 'year' | 'set_sem'
    targetYear = "",
    targetSem = "",
    setSemValue = "",
    setBatchValue = undefined,
    studentIds = [],
    promotedBy = "Admin",
    notes = ""
  } = req.body || {};

  if (!["semester", "year", "set_sem"].includes(mode)) {
    return res.status(400).json({ ok: false, error: "Invalid promotion mode" });
  }
  if (mode === "set_sem" && !String(setSemValue || "").trim()) {
    return res.status(400).json({ ok: false, error: "Target semester is required" });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const conditions = ["(status IS NULL OR status = '' OR status = 'active')"];
    const params = [];

    if (Array.isArray(studentIds) && studentIds.length > 0) {
      conditions.push("id IN (?)");
      params.push(studentIds);
    } else {
      if (collegeName && collegeName !== "ALL") {
        conditions.push("LOWER(TRIM(college_name)) = LOWER(TRIM(?))");
        params.push(collegeName);
      }
      if (targetYear && targetYear !== "ALL") {
        conditions.push("year = ?");
        params.push(normalizeAcademicYear(targetYear));
      }
      if (targetSem && targetSem !== "ALL") {
        conditions.push("sem = ?");
        params.push(String(targetSem).trim());
      }
    }

    const [matchingRows] = await conn.query(
      `SELECT id, college_name AS collegeName, year, sem, batch, status FROM students WHERE ${conditions.join(" AND ")}`,
      params
    );

    if (!matchingRows || matchingRows.length === 0) {
      await conn.rollback();
      return res.status(400).json({ ok: false, error: "No active students matched the upgrade filter." });
    }

    const updatesByTransition = new Map();
    const updateBuckets = new Map();
    let updatedCount = 0;
    let graduatedCount = 0;

    for (const st of matchingRows) {
      const prevYear = st.year || "";
      const prevSem = st.sem || defaultSemForYear(prevYear);
      let next = null;

      if (mode === "semester") {
        next = getNextSemesterTarget(prevYear, prevSem);
      } else if (mode === "year") {
        next = getNextYearTarget(prevYear, prevSem);
      } else if (mode === "set_sem") {
        const cleanSetSem = String(setSemValue).trim();
        const semNumMatch = cleanSetSem.match(/\d+/);
        let derivedYear = normalizeAcademicYear(prevYear);
        if (semNumMatch) {
          const n = Number(semNumMatch[0]);
          if (n <= 2) derivedYear = "First Year";
          else if (n <= 4) derivedYear = "Second Year";
          else if (n <= 6) derivedYear = "Third Year";
          else if (n <= 8) derivedYear = "Fourth Year";
        }
        next = { year: derivedYear, sem: cleanSetSem, status: "active" };
      }

      if (!next) continue;

      const nextBatch = setBatchValue !== undefined ? String(setBatchValue).trim() : (st.batch || "");
      const bucketKey = `${next.year}||${next.sem}||${nextBatch}||${next.status}`;
      if (!updateBuckets.has(bucketKey)) {
        updateBuckets.set(bucketKey, {
          year: next.year,
          sem: next.sem,
          batch: nextBatch,
          status: next.status,
          ids: []
        });
      }
      updateBuckets.get(bucketKey).ids.push(st.id);

      updatedCount++;
      if (next.status === "graduated") graduatedCount++;

      const key = `${st.collegeName}||${prevYear}||${prevSem}||${next.year}||${next.sem}`;
      if (!updatesByTransition.has(key)) {
        updatesByTransition.set(key, {
          collegeName: st.collegeName,
          fromYear: prevYear,
          fromSem: prevSem,
          toYear: next.year,
          toSem: next.sem,
          count: 0
        });
      }
      updatesByTransition.get(key).count += 1;
    }

    for (const bucket of updateBuckets.values()) {
      for (let i = 0; i < bucket.ids.length; i += 500) {
        const chunkIds = bucket.ids.slice(i, i + 500);
        await conn.query(
          `UPDATE students SET year = ?, sem = ?, batch = ?, status = ? WHERE id IN (?)`,
          [bucket.year, bucket.sem, bucket.batch, bucket.status, chunkIds]
        );
      }
    }

    const createdPromotions = [];
    const promoValues = [];
    let idx = 0;
    for (const grp of updatesByTransition.values()) {
      const promoId = `promo_${Date.now()}_${idx++}_${Math.random().toString(36).slice(2, 6)}`;
      promoValues.push([
        promoId,
        grp.collegeName,
        mode,
        grp.fromYear,
        grp.fromSem,
        grp.toYear,
        grp.toSem,
        grp.count,
        String(promotedBy || "Admin").trim(),
        String(notes || "").trim()
      ]);
      createdPromotions.push({ id: promoId, ...grp });
    }
    if (promoValues.length > 0) {
      await conn.query(
        `INSERT INTO student_promotions
          (id, college_name, mode, from_year, from_sem, to_year, to_sem, student_count, promoted_by, notes)
         VALUES ?`,
        [promoValues]
      );
    }

    await conn.commit();
    res.json({ ok: true, count: updatedCount, graduatedCount, promotions: createdPromotions });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    conn.release();
  }
}

async function postStudentsToggleStatus(req, res) {
  const {
    studentIds = [],
    collegeName = "ALL",
    targetYear = "",
    targetSem = "",
    statusFilter = "",
    promotedBy = "Admin",
    notes = ""
  } = req.body || {};

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const conditions = [];
    const params = [];

    if (Array.isArray(studentIds) && studentIds.length > 0) {
      conditions.push("id IN (?)");
      params.push(studentIds);
    } else {
      if (collegeName && collegeName !== "ALL") {
        conditions.push("LOWER(TRIM(college_name)) = LOWER(TRIM(?))");
        params.push(collegeName);
      }
      if (targetYear && targetYear !== "ALL") {
        conditions.push("year = ?");
        params.push(normalizeAcademicYear(targetYear));
      }
      if (targetSem && targetSem !== "All" && targetSem !== "ALL") {
        conditions.push("sem = ?");
        params.push(String(targetSem).trim());
      }
      if (statusFilter === "active") {
        conditions.push("(status IS NULL OR status = '' OR status = 'active')");
      } else if (statusFilter === "inactive") {
        conditions.push("status = 'inactive'");
      } else if (statusFilter === "graduated") {
        conditions.push("status = 'graduated'");
      }
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const [matchingRows] = await conn.query(
      `SELECT id, college_name AS collegeName, year, sem, status FROM students ${whereSql}`,
      params
    );

    if (!matchingRows || matchingRows.length === 0) {
      await conn.rollback();
      return res.status(400).json({ ok: false, error: "No students matched to toggle status." });
    }

    let madeInactive = 0;
    let madeActive = 0;
    const grouped = new Map();
    const toInactiveIds = [];
    const toActiveIds = [];
    const toRestoreFourthYrIds = [];

    for (const st of matchingRows) {
      const curStatus = (st.status || "active").toLowerCase();
      const nextStatus = curStatus === "inactive" ? "active" : "inactive";
      if (nextStatus === "inactive") {
        toInactiveIds.push(st.id);
        madeInactive++;
      } else {
        if (st.year === "Graduated") toRestoreFourthYrIds.push(st.id);
        else toActiveIds.push(st.id);
        madeActive++;
      }

      const key = `${st.collegeName}||${curStatus}||${nextStatus}`;
      if (!grouped.has(key)) {
        grouped.set(key, {
          collegeName: st.collegeName,
          fromStatus: curStatus,
          toStatus: nextStatus,
          count: 0
        });
      }
      grouped.get(key).count += 1;
    }

    for (let i = 0; i < toInactiveIds.length; i += 500) {
      await conn.query("UPDATE students SET status = 'inactive' WHERE id IN (?)", [toInactiveIds.slice(i, i + 500)]);
    }
    for (let i = 0; i < toActiveIds.length; i += 500) {
      await conn.query("UPDATE students SET status = 'active' WHERE id IN (?)", [toActiveIds.slice(i, i + 500)]);
    }
    for (let i = 0; i < toRestoreFourthYrIds.length; i += 500) {
      await conn.query("UPDATE students SET status = 'active', year = 'Fourth Year' WHERE id IN (?)", [toRestoreFourthYrIds.slice(i, i + 500)]);
    }

    const promoValues = [];
    let idx = 0;
    for (const grp of grouped.values()) {
      const promoId = `status_${Date.now()}_${idx++}_${Math.random().toString(36).slice(2, 6)}`;
      promoValues.push([
        promoId,
        grp.collegeName,
        "status_toggle",
        grp.fromStatus,
        "",
        grp.toStatus,
        "",
        grp.count,
        String(promotedBy || "Admin").trim(),
        String(notes || "").trim()
      ]);
    }
    if (promoValues.length > 0) {
      await conn.query(
        `INSERT INTO student_promotions
          (id, college_name, mode, from_year, from_sem, to_year, to_sem, student_count, promoted_by, notes)
         VALUES ?`,
        [promoValues]
      );
    }

    await conn.commit();
    res.json({ ok: true, count: matchingRows.length, madeInactive, madeActive });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    conn.release();
  }
}

async function putStudentsId(req, res) {
  const { id } = req.params;
  const { collegeName, year, sem, batch, status, department, registerNo, studentName, email, phone } = req.body;
  if (!collegeName || !year || !department || !studentName || !studentName.trim()) {
    return res.status(400).json({ ok: false, error: "College, Year, Department and Student Name are required" });
  }
  const cleanYear = normalizeAcademicYear(year);
  const cleanSem = sem !== undefined ? String(sem).trim() : defaultSemForYear(cleanYear);
  const cleanStatus = (status || "").trim() || (cleanYear === "Graduated" ? "graduated" : "active");
  try {
    await pool.query(
      `UPDATE students
       SET college_name = ?, year = ?, sem = ?, batch = ?, status = ?, department = ?, register_no = ?, student_name = ?, email = ?, phone = ?
       WHERE id = ?`,
      [
        collegeName.trim(),
        cleanYear,
        cleanSem,
        (batch || "").trim(),
        cleanStatus,
        department.trim(),
        (registerNo || "").trim(),
        studentName.trim(),
        (email || "").trim(),
        (phone || "").trim(),
        id
      ]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function deleteStudentsBulkDelete(req, res) {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ ok: false, error: "Ids array required" });
  }
  try {
    await pool.query("DELETE FROM students WHERE id IN (?)", [ids]);
    res.json({ ok: true, count: ids.length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function deleteStudentsId(req, res) {
  const { id } = req.params;
  try {
    await pool.query("DELETE FROM students WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function getBatches(_req, res) {
  try {
    const [rows] = await pool.query("SELECT id, name, created_at AS createdAt FROM student_batches ORDER BY name ASC");
    res.json({ ok: true, batches: rows });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postBatches(req, res) {
  const cleanName = String(req.body?.name || "").trim();
  if (!cleanName) {
    return res.status(400).json({ ok: false, error: "Batch name is required" });
  }
  if (cleanName.length > 40) {
    return res.status(400).json({ ok: false, error: "Batch name must be 40 characters or fewer" });
  }
  try {
    const [existing] = await pool.query("SELECT id, name FROM student_batches WHERE name = ? LIMIT 1", [cleanName]);
    if (existing.length > 0) {
      return res.status(400).json({ ok: false, error: `Batch "${cleanName}" already exists` });
    }
    const [result] = await pool.query("INSERT INTO student_batches (name) VALUES (?)", [cleanName]);
    res.json({ ok: true, batch: { id: result.insertId, name: cleanName } });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function deleteBatchesId(req, res) {
  const { id } = req.params;
  try {
    await pool.query("DELETE FROM student_batches WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

module.exports = {
  postStudents,
  postStudentsBulk,
  postStudentsPromote,
  postStudentsToggleStatus,
  putStudentsId,
  deleteStudentsBulkDelete,
  deleteStudentsId,
  getBatches,
  postBatches,
  deleteBatchesId,
};
