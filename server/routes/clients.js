const express = require("express");
const router = express.Router();
const controller = require("../controllers/clientsController");
const { requireAuth, requireRole } = require("../middleware/auth");

router.get("/clients", requireAuth, controller.getClients);
router.post("/clients", requireAuth, requireRole("admin", "coordinator"), controller.postClients);
router.put("/clients/:name", requireAuth, requireRole("admin", "coordinator"), controller.putClientsName);
router.delete("/clients/:name", requireAuth, requireRole("admin", "coordinator"), controller.deleteClientsName);

module.exports = router;
