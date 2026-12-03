const express = require("express");
const router = express.Router();
const superAdminController = require("../controllers/superAdminController");
const { verifyToken, requireRoles } = require("../middlewares/authMiddleware");

// ==========================================
// SUPER ADMIN APIS (/api/superadmin/*)
// ==========================================

// Create / Initialize Super Admin account (Public / initial bootstrap setup)
router.post(
  "/api/superadmin/create-superadmin",
  superAdminController.createSuperAdmin
);

// All routes below require valid token and 'superAdmin' role
// Dashboard
router.get(
  "/api/superadmin/dashboard",
  verifyToken,
  requireRoles("superAdmin"),
  superAdminController.getDashboardStats
);

// Admin account management
router.get(
  "/api/superadmin/admins",
  verifyToken,
  requireRoles("superAdmin"),
  superAdminController.getAdmins
);
router.post(
  "/api/superadmin/admins",
  verifyToken,
  requireRoles("superAdmin"),
  superAdminController.createAdmin
);
router.get(
  "/api/superadmin/admins/:id",
  verifyToken,
  requireRoles("superAdmin"),
  superAdminController.getAdminById
);
router.put(
  "/api/superadmin/admins/:id",
  verifyToken,
  requireRoles("superAdmin"),
  superAdminController.updateAdmin
);
router.patch(
  "/api/superadmin/admins/:id/status",
  verifyToken,
  requireRoles("superAdmin"),
  superAdminController.updateAdminStatus
);
router.delete(
  "/api/superadmin/admins/:id",
  verifyToken,
  requireRoles("superAdmin"),
  superAdminController.deleteAdmin
);

// Admin Permissions Direct Update (SuperAdmin Only)
router.put(
  "/api/superadmin/admins/:id/permissions",
  verifyToken,
  requireRoles("superAdmin"),
  superAdminController.updateAdminPermissions
);
router.post(
  "/api/superadmin/admins/:id/permissions",
  verifyToken,
  requireRoles("superAdmin"),
  superAdminController.updateAdminPermissions
);
router.put(
  "/updateAdminPermissions/:id",
  verifyToken,
  requireRoles("superAdmin"),
  superAdminController.updateAdminPermissions
);

// Admin CRUD Direct Aliases
router.get("/getAllAdmins", verifyToken, requireRoles("superAdmin"), superAdminController.getAdmins);
router.get("/getAdminById/:id", verifyToken, requireRoles("superAdmin"), superAdminController.getAdminById);
router.post("/addAdmin", verifyToken, requireRoles("superAdmin"), superAdminController.createAdmin);
router.put("/updateAdmin/:id", verifyToken, requireRoles("superAdmin"), superAdminController.updateAdmin);
router.delete("/deleteAdmin/:id", verifyToken, requireRoles("superAdmin"), superAdminController.deleteAdmin);

// Student profiles list
router.get(
  "/api/superadmin/students",
  verifyToken,
  requireRoles("superAdmin"),
  superAdminController.getSuperAdminStudents
);

// Reports & analytics
router.get(
  "/api/superadmin/reports",
  verifyToken,
  requireRoles("superAdmin"),
  superAdminController.getReports
);


// Users management & Role assignment (SuperAdmin Only)
router.get(
  "/api/superadmin/users",
  verifyToken,
  requireRoles("superAdmin"),
  superAdminController.getAllUsers
);
router.get(
  "/getAllUsers",
  verifyToken,
  requireRoles("superAdmin"),
  superAdminController.getAllUsers
);
router.get(
  "/getSuperAdminUsers",
  verifyToken,
  requireRoles("superAdmin"),
  superAdminController.getAllUsers
);
router.post(
  "/api/superadmin/assign-role",
  verifyToken,
  requireRoles("superAdmin"),
  superAdminController.assignUserRole
);
router.post(
  "/assignRole",
  verifyToken,
  requireRoles("superAdmin"),
  superAdminController.assignUserRole
);

// Superadmin Applications view
router.get(
  "/api/superadmin/applications",
  verifyToken,
  requireRoles("superAdmin"),
  superAdminController.getSuperAdminApplications
);


module.exports = router;
