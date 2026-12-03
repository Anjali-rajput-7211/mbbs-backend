// ==========================================
// COUNSELLING MANAGEMENT ROUTES (MVC)
// Admin & SuperAdmin Endpoints
// Strict Dynamic RBAC Authorization
// ==========================================

const express = require("express");
const router = express.Router();
const counsellingManagementController = require("../controllers/counsellingManagementController");
const { verifyToken, requirePermission } = require("../middlewares/authMiddleware");

// Helper permission checker for Counselling Reports
const checkReportsPermission = (req, res, next) => {
  if (req.userRole === "superAdmin") return next();
  const perms = Array.isArray(req.user?.permissions) ? req.user.permissions : [];
  if (
    perms.includes("*") ||
    perms.includes("reports.view") ||
    perms.includes("view_reports") ||
    perms.includes("counsellingRequests.view") ||
    perms.includes("view_counselling")
  ) {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: "Forbidden: You do not possess the required permission to view counselling reports.",
  });
};

// 1. Counselling Dashboard Statistics
router.get(
  "/api/admin/counselling/dashboard-stats",
  verifyToken,
  requirePermission("counsellingRequests.view"),
  counsellingManagementController.getDashboardStats
);

// 2. Approve Counselling Request (Supports both PUT & PATCH)
router.put(
  "/api/admin/counselling-requests/:id/approve",
  verifyToken,
  requirePermission("counsellingRequests.updateStatus"),
  counsellingManagementController.approveRequest
);
router.patch(
  "/api/admin/counselling-requests/:id/approve",
  verifyToken,
  requirePermission("counsellingRequests.updateStatus"),
  counsellingManagementController.approveRequest
);

// 3. Reject Counselling Request (Requires Reason, supports both PUT & PATCH)
router.put(
  "/api/admin/counselling-requests/:id/reject",
  verifyToken,
  requirePermission("counsellingRequests.updateStatus"),
  counsellingManagementController.rejectRequest
);
router.patch(
  "/api/admin/counselling-requests/:id/reject",
  verifyToken,
  requirePermission("counsellingRequests.updateStatus"),
  counsellingManagementController.rejectRequest
);

// 4. Automatic Counsellor Assignment
router.post(
  "/api/admin/counselling-assignments/auto-assign",
  verifyToken,
  requirePermission("counsellingAssignments.create"),
  counsellingManagementController.autoAssignCounsellor
);

// 5. Counsellor Management CRUD & Directory
router.get(
  "/api/admin/counsellors",
  verifyToken,
  requirePermission("counsellingAssignments.view"),
  counsellingManagementController.getCounsellors
);

router.post(
  "/api/admin/counsellors",
  verifyToken,
  requirePermission("counsellingAssignments.create"),
  counsellingManagementController.createCounsellor
);

router.put(
  "/api/admin/counsellors/:id",
  verifyToken,
  requirePermission("counsellingAssignments.create"),
  counsellingManagementController.updateCounsellor
);

router.patch(
  "/api/admin/counsellors/:id/status",
  verifyToken,
  requirePermission("counsellingAssignments.create"),
  counsellingManagementController.toggleCounsellorStatus
);

// 6. Appointments & Sessions Monitoring (Admin)
router.get(
  "/api/admin/counselling/appointments",
  verifyToken,
  requirePermission("counsellingAssignments.view"),
  counsellingManagementController.getAllAppointmentsAdmin
);

router.patch(
  "/api/admin/counselling/appointments/:id/status",
  verifyToken,
  requirePermission("counsellingAssignments.complete"),
  counsellingManagementController.updateAppointmentStatusAdmin
);

// 7. Counselling Reports & Analytics
router.get(
  "/api/admin/counselling/reports",
  verifyToken,
  checkReportsPermission,
  counsellingManagementController.getCounsellingReports
);

module.exports = router;
