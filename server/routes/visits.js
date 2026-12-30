const express = require("express");
const router = express.Router();
const controller = require("../controllers/visitsController");

router.post("/visits", controller.postVisits);
router.post("/visits/upload", controller.uploadVisitDocument);
router.post("/visits/bulk", controller.postVisitsBulk);
router.delete("/visits/:id", controller.deleteVisitsId);
router.post("/visits/bulk-delete", controller.postVisitsBulkDelete);
router.get("/visit-notes", controller.getVisitNotes);
router.post("/visit-notes", controller.postVisitNotes);
router.get("/visit-drive", controller.getVisitDrive);
router.get("/visit-drive/:id", controller.getVisitDriveId);
router.post("/visit-drive", controller.postVisitDrive);
router.post("/visit-drive/bulk-folders", controller.postVisitDriveBulkFolders);
router.patch("/visit-drive/:id", controller.patchVisitDriveId);
router.delete("/visit-drive/:id", controller.deleteVisitDriveId);

module.exports = router;
