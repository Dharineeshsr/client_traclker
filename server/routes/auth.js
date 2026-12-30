const express = require("express");
const router = express.Router();
const controller = require("../controllers/authController");
const { requireAuth } = require("../middleware/auth");

router.get("/health", controller.getHealth);
router.get("/auth/google-config", controller.getAuthGoogleConfig);
router.post("/auth/google", controller.postAuthGoogle);
router.post("/auth/login", controller.postAuthLogin);
router.get("/auth/me", requireAuth, controller.getAuthMe);

module.exports = router;
