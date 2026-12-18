const express = require("express");
const router = express.Router();
const controller = require("../controllers/calendarController");

router.get("/calendar-events", controller.getCalendarEvents);
router.post("/calendar-events", controller.postCalendarEvents);
router.delete("/calendar-events/:id", controller.deleteCalendarEventsId);

module.exports = router;
