const express = require("express");
const router = express.Router();
const controller = require("../controllers/studentsController");

router.post("/students", controller.postStudents);
router.post("/students/bulk", controller.postStudentsBulk);
router.post("/students/promote", controller.postStudentsPromote);
router.post("/students/toggle-status", controller.postStudentsToggleStatus);
router.put("/students/:id", controller.putStudentsId);
router.delete("/students/bulk-delete", controller.deleteStudentsBulkDelete);
router.delete("/students/:id", controller.deleteStudentsId);
router.get("/batches", controller.getBatches);
router.post("/batches", controller.postBatches);
router.delete("/batches/:id", controller.deleteBatchesId);

module.exports = router;
