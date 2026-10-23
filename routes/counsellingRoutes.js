const express = require("express");
const router = express.Router();
const counsellingController = require("../controllers/counsellingController");
const { verifyToken, requireRoles } = require("../middlewares/authMiddleware");

// ==========================================
// ADMIN & COUNSELLING APIS (/api/admin/*)
// Accessible by Admin and SuperAdmin
// ==========================================

// Dashboard stats
router.get(
  "/api/admin/dashboard",
  verifyToken,
  requireRoles("admin", "superAdmin"),
  counsellingController.getAdminDashboard
);

// Student directory & verification
router.get(
  "/api/admin/students",
  verifyToken,
  requireRoles("admin", "superAdmin"),
  counsellingController.getAdminStudents
);
router.get(
  "/api/admin/students/:id",
  verifyToken,
  requireRoles("admin", "superAdmin"),
  counsellingController.getStudentById
);
router.patch(
  "/api/admin/students/:id/verify-document",
  verifyToken,
  requireRoles("admin", "superAdmin"),
  counsellingController.verifyDocument
);
router.get(
  "/api/admin/students/:id/eligibility",
  verifyToken,
  requireRoles("admin", "superAdmin"),
  counsellingController.checkEligibility
);

// Public portal stats (real counts from DB, zero dummy data)
router.get("/api/public/portal-stats", counsellingController.getPublicPortalStats);

module.exports = router;

