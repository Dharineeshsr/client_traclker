const { pool } = require("../config/db");
const {
  DRIVE_META_SELECT,
  ensureDefaultClientFolders,
  syncToGoogleSheet,
  safeJsonParse,
  countMarkedStudents,
  createNotification,
} = require("../utils/helpers");



async function getCalendarEvents(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT id, title, description, DATE_FORMAT(event_date, '%Y-%m-%d') AS eventDate,
              start_time AS startTime, end_time AS endTime,
              repeat_days AS repeatDays, include_saturday AS includeSaturday,
              include_sunday AS includeSunday, priority, category,
              trainer_name AS trainerName, college_name AS collegeName, course_name AS courseName,
              created_by AS createdBy, created_by_role AS createdByRole,
              created_at AS createdAt, updated_at AS updatedAt
       FROM calendar_events
       ORDER BY event_date ASC, start_time ASC, created_at ASC`
    );
    const events = (rows || []).map((r) => ({
      ...r,
      repeatDays: Number(r.repeatDays) || 1,
      includeSaturday: Boolean(r.includeSaturday),
      includeSunday: Boolean(r.includeSunday),
    }));
    res.json({ ok: true, events });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postCalendarEvents(req, res) {
  try {
    const body = req.body || {};
    const id = String(body.id || `cal-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`).trim();
    const title = String(body.title || "").trim();
    const description = String(body.description || "").trim();
    const eventDate = String(body.eventDate || "").trim();
    const startTime = String(body.startTime || "").trim().slice(0, 10);
    const endTime = String(body.endTime || "").trim().slice(0, 10);
    const repeatDays = Math.max(1, Math.min(365, parseInt(body.repeatDays, 10) || 1));
    const includeSaturday = body.includeSaturday === false || body.includeSaturday === 0 ? 0 : 1;
    const includeSunday = body.includeSunday === false || body.includeSunday === 0 ? 0 : 1;
    const priority = ["low", "high"].includes(String(body.priority || "").toLowerCase())
      ? String(body.priority).toLowerCase()
      : "low";
    const category = String(body.category || "General").trim() === "Training" ? "Training" : "General";
    const trainerName = category === "Training" ? String(body.trainerName || "").trim() : "";
    const collegeName = category === "Training" ? String(body.collegeName || "").trim() : "";
    const courseName = category === "Training" ? String(body.courseName || "").trim() : "";
    const createdBy = String(body.createdBy || "").trim();
    const createdByRole = String(body.createdByRole || "").trim();

    if (!title || !eventDate) {
      return res.status(400).json({ ok: false, error: "Title and start date are required." });
    }

    await pool.query(
      `INSERT INTO calendar_events
         (id, title, description, event_date, start_time, end_time, repeat_days, include_saturday, include_sunday, priority, category, trainer_name, college_name, course_name, created_by, created_by_role)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         title = VALUES(title),
         description = VALUES(description),
         event_date = VALUES(event_date),
         start_time = VALUES(start_time),
         end_time = VALUES(end_time),
         repeat_days = VALUES(repeat_days),
         include_saturday = VALUES(include_saturday),
         include_sunday = VALUES(include_sunday),
         priority = VALUES(priority),
         category = VALUES(category),
         trainer_name = VALUES(trainer_name),
         college_name = VALUES(college_name),
         course_name = VALUES(course_name)`,
      [id, title, description, eventDate, startTime, endTime, repeatDays, includeSaturday, includeSunday, priority, category, trainerName, collegeName, courseName, createdBy, createdByRole]
    );

    res.json({
      ok: true,
      event: {
        id,
        title,
        description,
        eventDate,
        startTime,
        endTime,
        repeatDays,
        includeSaturday: Boolean(includeSaturday),
        includeSunday: Boolean(includeSunday),
        priority,
        category,
        trainerName,
        collegeName,
        courseName,
        createdBy,
        createdByRole,
      },
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function deleteCalendarEventsId(req, res) {
  try {
    const id = String(req.params.id || "").trim();
    if (!id) return res.status(400).json({ ok: false, error: "Missing event id" });
    await pool.query("DELETE FROM calendar_events WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

module.exports = {
  getCalendarEvents,
  postCalendarEvents,
  deleteCalendarEventsId,
};
