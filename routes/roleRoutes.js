const express = require("express");
const router = express.Router();
const roleController = require("../controllers/roleController");
const { verifyToken, requirePermission } = require("../middlewares/authMiddleware");

// ==========================================
// ROLE & PERMISSION MANAGEMENT ROUTES
// Protected by token and granular permissions
// Super Admin bypasses restrictions automatically
// ==========================================

// 1. Get system permissions catalog
router.get(
  "/getPermissions",
  verifyToken,
  requirePermission("view_roles"),
  roleController.getPermissions
);
router.get(
  "/api/permissions",
  verifyToken,
  requirePermission("view_roles"),
  roleController.getPermissions
);

// 2. Read All Roles
router.get(
  "/getAllRoles",
  verifyToken,
  requirePermission("view_roles"),
  roleController.getAllRoles
);
router.get(
  "/api/roles",
  verifyToken,
  requirePermission("view_roles"),
  roleController.getAllRoles
);

// 3. Read Single Role by ID
router.get(
  "/getRoleById/:id",
  verifyToken,
  requirePermission("view_roles"),
  roleController.getRoleById
);
router.get(
  "/api/roles/:id",
  verifyToken,
  requirePermission("view_roles"),
  roleController.getRoleById
);

// 4. Create Role
router.post(
  "/addRole",
  verifyToken,
  requirePermission("create_roles"),
  roleController.addRole
);
router.post(
  "/api/roles",
  verifyToken,
  requirePermission("create_roles"),
  roleController.addRole
);

// 5. Update Role
router.put(
  "/updateRole/:id",
  verifyToken,
  requirePermission("edit_roles"),
  roleController.updateRole
);
router.put(
  "/api/roles/:id",
  verifyToken,
  requirePermission("edit_roles"),
  roleController.updateRole
);

// 6. Delete Role
router.delete(
  "/deleteRole/:id",
  verifyToken,
  requirePermission("delete_roles"),
  roleController.deleteRole
);
router.delete(
  "/api/roles/:id",
  verifyToken,
  requirePermission("delete_roles"),
  roleController.deleteRole
);

// 7. Permanent Delete Role
router.delete(
  "/hardDeleteRole/:id",
  verifyToken,
  requirePermission("delete_roles"),
  roleController.hardDeleteRole
);

// 8. Restore Soft-Deleted Role
router.patch(
  "/restoreRole/:id",
  verifyToken,
  requirePermission("edit_roles"),
  roleController.restoreRole
);

module.exports = router;
