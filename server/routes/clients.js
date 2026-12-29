const express = require("express");
const router = express.Router();
const controller = require("../controllers/clientsController");

router.get("/clients", controller.getClients);
router.post("/clients", controller.postClients);
router.put("/clients/:name", controller.putClientsName);
router.delete("/clients/:name", controller.deleteClientsName);

module.exports = router;
