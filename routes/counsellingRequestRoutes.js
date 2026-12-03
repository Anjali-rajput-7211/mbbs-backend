const express = require("express");
const router = express.Router();
const counsellingRequestController = require("../controllers/counsellingRequestController");
const counsellingResultController = require("../controllers/counsellingResultController");
const { verifyToken, requireRoles, requirePermission } = require("../middlewares/authMiddleware");

// ==========================================
// COUNSELLING REQUEST ROUTES (MVC)
// Candidate & Administrative Endpoints
// ==========================================

// 1. Entrance Exams Catalog (Public / Form Helper)
router.get("/api/entrance-exams", counsellingRequestController.getAllEntranceExams);
router.get("/getAllEntranceExams", counsellingRequestController.getAllEntranceExams);

// 2. Candidate Endpoints (Protected by User Token)
// 2.1 Submit Counselling Request
router.post(
  "/api/counselling-requests",
  verifyToken,
  counsellingRequestController.createCounsellingRequest
);
router.post(
  "/createCounsellingRequest",
  verifyToken,
  counsellingRequestController.createCounsellingRequest
);

// 2.2 Student: View Own Counselling Requests
router.get(
  "/api/counselling-requests/my-requests",
  verifyToken,
  counsellingRequestController.getMyCounsellingRequests
);
router.get(
  "/api/counselling-requests/my",
  verifyToken,
  counsellingRequestController.getMyCounsellingRequests
);
router.get(
  "/getMyCounsellingRequests",
  verifyToken,
  counsellingRequestController.getMyCounsellingRequests
);

// 2.3 Student: View Single Own Counselling Request
router.get(
  "/api/counselling-requests/my-requests/:id",
  verifyToken,
  counsellingRequestController.getMyCounsellingRequestById
);
router.get(
  "/api/counselling-requests/:id",
  verifyToken,
  counsellingRequestController.getCounsellingRequestById
);
router.get(
  "/getCounsellingRequestById/:id",
  verifyToken,
  counsellingRequestController.getCounsellingRequestById
);

// 2.4 Student: Cancel Own Request
router.patch(
  "/api/counselling-requests/:id/cancel",
  verifyToken,
  counsellingRequestController.cancelCounsellingRequest
);
router.put(
  "/cancelCounsellingRequest/:id",
  verifyToken,
  counsellingRequestController.cancelCounsellingRequest
);

// ==========================================
// 3. Administrative Endpoints (Admin & SuperAdmin)
// Protected by Dynamic RBAC Permissions
// ==========================================

// 3.1 Admin: View All Requests Directory (Paginated, Search, Filters)
router.get(
  "/api/admin/counselling-requests",
  verifyToken,
  requirePermission("counsellingRequests.view"),
  counsellingRequestController.getAllCounsellingRequests
);
router.get(
  "/api/counselling-requests",
  verifyToken,
  requirePermission("counsellingRequests.view"),
  counsellingRequestController.getAllCounsellingRequests
);
router.get(
  "/getAllCounsellingRequests",
  verifyToken,
  requirePermission("counsellingRequests.view"),
  counsellingRequestController.getAllCounsellingRequests
);

// 3.2 Admin: View Request Details
router.get(
  "/api/admin/counselling-requests/:id",
  verifyToken,
  requirePermission("counsellingRequests.viewDetails"),
  counsellingRequestController.getCounsellingRequestById
);

// 3.3 Admin: Update Request Status
router.patch(
  "/api/admin/counselling-requests/:id/status",
  verifyToken,
  requirePermission("counsellingRequests.updateStatus"),
  counsellingRequestController.updateCounsellingRequestStatus
);
router.patch(
  "/api/counselling-requests/:id/status",
  verifyToken,
  requirePermission("counsellingRequests.updateStatus"),
  counsellingRequestController.updateCounsellingRequestStatus
);
router.put(
  "/updateCounsellingRequestStatus/:id",
  verifyToken,
  requirePermission("counsellingRequests.updateStatus"),
  counsellingRequestController.updateCounsellingRequestStatus
);

// 3.4 Admin: Update Request Priority
router.patch(
  "/api/admin/counselling-requests/:id/priority",
  verifyToken,
  requirePermission("counsellingRequests.updatePriority"),
  counsellingRequestController.updateCounsellingRequestPriority
);

// ==========================================
// 4. COUNSELLING RESULTS & RECOMMENDATIONS
// Protected by Backend Premium Subscription Entitlement
// ==========================================
// 4.1 Get Counselling Results (Student / Admin)
router.get(
  "/api/counselling-requests/:id/results",
  verifyToken,
  counsellingResultController.getCounsellingResults
);
router.get(
  "/api/counselling-results/:id",
  verifyToken,
  counsellingResultController.getCounsellingResults
);

// 4.2 Publish Recommendations (Counsellor / Admin)
router.post(
  "/api/admin/counselling-requests/:id/recommendations",
  verifyToken,
  requirePermission("counsellingRequests.edit"),
  counsellingResultController.publishRecommendations
);
router.put(
  "/api/admin/counselling-requests/:id/recommendations",
  verifyToken,
  requirePermission("counsellingRequests.edit"),
  counsellingResultController.publishRecommendations
);

module.exports = router;
