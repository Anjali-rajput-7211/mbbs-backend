const express = require("express");
const router = express.Router();
const counsellingAssignmentController = require("../controllers/counsellingAssignmentController");
const { verifyToken, requirePermission } = require("../middlewares/authMiddleware");

// ==========================================
// COUNSELLING ASSIGNMENT ROUTES (MVC)
// Strict dynamic RBAC permissions & clean REST endpoints
// ==========================================

// 1. Directory of Available Counsellors
router.get(
  "/api/counselling-assignments/counsellors",
  verifyToken,
  requirePermission("counsellingAssignments.view"),
  counsellingAssignmentController.getCounsellors
);
router.get(
  "/api/counsellors",
  verifyToken,
  counsellingAssignmentController.getCounsellors
);
router.get(
  "/getAllCounsellors",
  verifyToken,
  counsellingAssignmentController.getCounsellors
);

// 2. Candidate's own assignments (Student Portal)
router.get(
  "/api/counselling-assignments/my",
  verifyToken,
  counsellingAssignmentController.getMyAssignments
);
router.get(
  "/getMyCounsellingAssignments",
  verifyToken,
  counsellingAssignmentController.getMyAssignments
);

// 3. Active assignment by specific Counselling Request ID
router.get(
  "/api/counselling-assignments/by-request/:requestId",
  verifyToken,
  counsellingAssignmentController.getAssignmentByRequestId
);
router.get(
  "/getAssignmentByRequestId/:requestId",
  verifyToken,
  counsellingAssignmentController.getAssignmentByRequestId
);

// 4. Get All Assignments (Paginated & Filtered - Admin Desk)
router.get(
  "/api/counselling-assignments",
  verifyToken,
  requirePermission("counsellingAssignments.view"),
  counsellingAssignmentController.getAssignments
);
router.get(
  "/getAllCounsellingAssignments",
  verifyToken,
  requirePermission("counsellingAssignments.view"),
  counsellingAssignmentController.getAssignments
);

// 5. Get Single Assignment Details
router.get(
  "/api/counselling-assignments/:id",
  verifyToken,
  requirePermission("counsellingAssignments.viewDetails"),
  counsellingAssignmentController.getAssignmentById
);
router.get(
  "/getCounsellingAssignmentById/:id",
  verifyToken,
  requirePermission("counsellingAssignments.viewDetails"),
  counsellingAssignmentController.getAssignmentById
);

// 6. Create Assignment / Assign Counsellor to Request
router.post(
  "/api/counselling-assignments",
  verifyToken,
  requirePermission("counsellingAssignments.create"),
  counsellingAssignmentController.createAssignment
);
router.post(
  "/assignCounsellor",
  verifyToken,
  requirePermission("counsellingAssignments.create"),
  counsellingAssignmentController.createAssignment
);

// 7. Reassign Counsellor to Request
router.patch(
  "/api/counselling-assignments/:id/reassign",
  verifyToken,
  requirePermission("counsellingAssignments.reassign"),
  counsellingAssignmentController.reassignCounsellor
);
router.post(
  "/api/counselling-assignments/:id/reassign",
  verifyToken,
  requirePermission("counsellingAssignments.reassign"),
  counsellingAssignmentController.reassignCounsellor
);
router.put(
  "/reassignCounsellor/:id",
  verifyToken,
  requirePermission("counsellingAssignments.reassign"),
  counsellingAssignmentController.reassignCounsellor
);

// 8. Complete Assignment
router.patch(
  "/api/counselling-assignments/:id/complete",
  verifyToken,
  requirePermission("counsellingAssignments.complete"),
  counsellingAssignmentController.completeAssignment
);
router.put(
  "/completeCounsellingAssignment/:id",
  verifyToken,
  requirePermission("counsellingAssignments.complete"),
  counsellingAssignmentController.completeAssignment
);

module.exports = router;
