const express = require("express");
const router = express.Router();
const controller = require("../controllers/navigatorController");

router.get("/navigator-tables", controller.getNavigatorTables);
router.post("/navigator-tables/sync", controller.postNavigatorTablesSync);

module.exports = router;
