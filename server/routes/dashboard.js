const express = require("express");
const router = express.Router();
const controller = require("../controllers/dashboardController");
const { requireAuth, requireRole, requirePermission } = require("../middleware/auth");

router.get("/all", requireAuth, controller.getAll);
router.post("/reports", requireAuth, requirePermission("acg_log", "create"), controller.postReports);
router.delete("/reports/bulk-delete", requireAuth, requireRole("admin", "coordinator"), controller.bulkDeleteReports);
router.delete("/reports/:id", requireAuth, requireRole("admin", "coordinator"), controller.deleteReport);
router.post("/grievances/resolve", requireAuth, requirePermission("acg_grievance", "update"), controller.postGrievancesResolve);
router.delete("/grievances/bulk-delete", requireAuth, requireRole("admin", "coordinator"), controller.bulkDeleteGrievances);
router.delete("/grievances", requireAuth, requireRole("admin", "coordinator"), controller.deleteGrievance);
router.post("/sync/test", requireAuth, requireRole("admin"), controller.postSyncTest);

module.exports = router;
