const express = require("express");
const router = express.Router();
const controller = require("../controllers/dashboardController");

router.get("/all", controller.getAll);
router.post("/reports", controller.postReports);
router.delete("/reports/bulk-delete", controller.bulkDeleteReports);
router.delete("/reports/:id", controller.deleteReport);
router.post("/grievances/resolve", controller.postGrievancesResolve);
router.delete("/grievances/bulk-delete", controller.bulkDeleteGrievances);
router.delete("/grievances", controller.deleteGrievance);
router.post("/sync/test", controller.postSyncTest);

module.exports = router;
