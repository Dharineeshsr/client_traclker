const express = require("express");
const router = express.Router();
const controller = require("../controllers/authController");

router.get("/health", controller.getHealth);
router.get("/auth/google-config", controller.getAuthGoogleConfig);
router.post("/auth/google", controller.postAuthGoogle);

module.exports = router;
