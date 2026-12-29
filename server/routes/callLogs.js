const express = require("express");
const router = express.Router();
const controller = require("../controllers/callLogsController");

router.get("/call-logs", controller.getCallLogs);
router.post("/call-logs", controller.postCallLogs);
router.delete("/call-logs/bulk-delete", controller.bulkDeleteCallLogs);
router.delete("/call-logs/:id", controller.deleteCallLogsId);

module.exports = router;
