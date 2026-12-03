const express = require("express");
const router = express.Router();
const applicationController = require("../controllers/applicationController");
const { verifyToken, requirePermission, requireRoles } = require("../middlewares/authMiddleware");

// ==========================================
// APPLICATION MANAGEMENT ROUTES
// Protected by token and granular permissions
// Super Admin bypasses restrictions automatically
// ==========================================

// 1. Get all applications (Admin / Super Admin)
router.get(
  "/getAllApplications",
  verifyToken,
  requireRoles("admin", "superAdmin"),
  applicationController.getAllApplications
);
router.get(
  "/api/applications",
  verifyToken,
  requireRoles("admin", "superAdmin"),
  applicationController.getAllApplications
);

// 2. Get current logged-in student's applications (Student accessible)
router.get(
  "/getMyApplications",
  verifyToken,
  applicationController.getMyApplications
);

// 3. Get single application by ID (Student owner or Admin with view_applications)
router.get(
  "/getApplicationById/:id",
  verifyToken,
  applicationController.getApplicationById
);
router.get(
  "/api/applications/:id",
  verifyToken,
  applicationController.getApplicationById
);

// 4. Create new application (Student self-service or Admin with create_applications)
router.post(
  "/addApplication",
  verifyToken,
  applicationController.addApplication
);
router.post(
  "/api/applications",
  verifyToken,
  applicationController.addApplication
);

// 5. Update application status (requires edit_applications)
router.put(
  "/updateApplicationStatus/:id",
  verifyToken,
  requirePermission("edit_applications"),
  applicationController.updateApplicationStatus
);
router.put(
  "/updateApplication/:id",
  verifyToken,
  requirePermission("edit_applications"),
  applicationController.updateApplicationStatus
);

// 6. Delete application (requires delete_applications)
router.delete(
  "/deleteApplication/:id",
  verifyToken,
  requirePermission("delete_applications"),
  applicationController.deleteApplication
);

module.exports = router;
