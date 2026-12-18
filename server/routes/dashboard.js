const express = require("express");
const router = express.Router();
const controller = require("../controllers/dashboardController");

router.get("/all", controller.getAll);
router.post("/reports", controller.postReports);
router.post("/grievances/resolve", controller.postGrievancesResolve);
router.post("/sync/test", controller.postSyncTest);

module.exports = router;
