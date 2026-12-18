const express = require("express");
const router = express.Router();
const controller = require("../controllers/usersController");

router.post("/users", controller.postUsers);
router.post("/users/bulk", controller.postUsersBulk);
router.delete("/users/:id", controller.deleteUsersId);
router.get("/role-permissions", controller.getRolePermissions);
router.post("/role-permissions", controller.postRolePermissions);

module.exports = router;
