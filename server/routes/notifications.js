const express = require("express");
const router = express.Router();
const controller = require("../controllers/notificationsController");

router.get("/notifications", controller.getNotifications);
router.post("/notifications/read", controller.postNotificationsRead);

module.exports = router;
