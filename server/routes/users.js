const express = require("express");
const router = express.Router();
const controller = require("../controllers/usersController");
const { requireAuth, requireRole, requirePermission } = require("../middleware/auth");

router.post("/users", requireAuth, controller.postUsers);
router.post("/users/bulk", requireAuth, requirePermission("users", "create"), controller.postUsersBulk);
router.delete("/users/:id", requireAuth, requirePermission("users", "delete"), controller.deleteUsersId);
router.get("/role-permissions", requireAuth, controller.getRolePermissions);
router.post("/role-permissions", requireAuth, requireRole("admin"), controller.postRolePermissions);

module.exports = router;
