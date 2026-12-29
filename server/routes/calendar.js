const express = require("express");
const router = express.Router();
const controller = require("../controllers/calendarController");

router.get("/calendar-events", controller.getCalendarEvents);
router.post("/calendar-events", controller.postCalendarEvents);
router.delete("/calendar-events/clear-all", controller.clearAllCalendarEvents);
router.delete("/calendar-events/:id", controller.deleteCalendarEventsId);
router.get("/calendar-today-summary", controller.getTodaySummary);

module.exports = router;
