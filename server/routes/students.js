const express = require("express");
const router = express.Router();
const controller = require("../controllers/studentsController");
const { requireAuth, requirePermission } = require("../middleware/auth");

router.post("/students", requireAuth, requirePermission("training", "create"), controller.postStudents);
router.post("/students/bulk", requireAuth, requirePermission("training", "create"), controller.postStudentsBulk);
router.post("/students/promote", requireAuth, requirePermission("training", "update"), controller.postStudentsPromote);
router.post("/students/toggle-status", requireAuth, requirePermission("training", "update"), controller.postStudentsToggleStatus);
router.put("/students/:id", requireAuth, requirePermission("training", "update"), controller.putStudentsId);
router.delete("/students/bulk-delete", requireAuth, requirePermission("training", "delete"), controller.deleteStudentsBulkDelete);
router.delete("/students/:id", requireAuth, requirePermission("training", "delete"), controller.deleteStudentsId);
router.get("/batches", requireAuth, controller.getBatches);
router.post("/batches", requireAuth, requirePermission("training", "create"), controller.postBatches);
router.delete("/batches/:id", requireAuth, requirePermission("training", "delete"), controller.deleteBatchesId);

module.exports = router;
