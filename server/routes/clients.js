const express = require("express");
const router = express.Router();
const controller = require("../controllers/clientsController");

router.post("/clients", controller.postClients);
router.delete("/clients/:name", controller.deleteClientsName);

module.exports = router;
