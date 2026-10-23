const express = require("express");
const router = express.Router();
const universityController = require("../controllers/universityController");
const { verifyToken, requirePermission } = require("../middlewares/authMiddleware");

// Helper middleware: Checks view permission if user is an admin
const checkViewPermission = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return verifyToken(req, res, () => {
      if (req.userRole === "admin") {
        return requirePermission("view_universities")(req, res, next);
      }
      return next();
    });
  }
  return next();
};

// ==========================================
// UNIVERSITY DIRECTORY CRUD ROUTES
// Protected by token and granular permissions
// ==========================================

// 1. Read All (requires view_universities for staff)
router.get("/getAllUniversities", checkViewPermission, universityController.getAllUniversities);
router.get("/getAllUniversity", checkViewPermission, universityController.getAllUniversities);
router.get("/api/universities", checkViewPermission, universityController.getAllUniversities);

// 2. Read Single University by ID
router.get("/getUniversityById/:id", checkViewPermission, universityController.getUniversityById);
router.get("/api/universities/:id", checkViewPermission, universityController.getUniversityById);

// 2.1 Get Colleges affiliated with University
router.get("/api/universities/:id/colleges", checkViewPermission, universityController.getUniversityColleges);
router.get("/getUniversityColleges/:id", checkViewPermission, universityController.getUniversityColleges);

// 2.2 Get Complete University Hierarchy
router.get("/api/universities/:id/hierarchy", checkViewPermission, universityController.getUniversityHierarchy);
router.get("/getUniversityHierarchy/:id", checkViewPermission, universityController.getUniversityHierarchy);

// 3. Create University (requires create_universities)
router.post(
  "/addUniversity",
  verifyToken,
  requirePermission("create_universities"),
  universityController.addUniversity
);
router.post(
  "/api/universities",
  verifyToken,
  requirePermission("create_universities"),
  universityController.addUniversity
);

// 4. Update University (requires edit_universities)
router.put(
  "/updateUniversity/:id",
  verifyToken,
  requirePermission("edit_universities"),
  universityController.updateUniversity
);
router.put(
  "/api/universities/:id",
  verifyToken,
  requirePermission("edit_universities"),
  universityController.updateUniversity
);

// 4.1 Update / Toggle University Status (Activate / Deactivate)
router.patch(
  "/updateUniversityStatus/:id",
  verifyToken,
  requirePermission("edit_universities"),
  universityController.updateUniversityStatus
);
router.patch(
  "/api/universities/:id/status",
  verifyToken,
  requirePermission("edit_universities"),
  universityController.updateUniversityStatus
);

// 5. Delete University (requires delete_universities)
router.delete(
  "/deleteUniversity/:id",
  verifyToken,
  requirePermission("delete_universities"),
  universityController.deleteUniversity
);
router.delete(
  "/api/universities/:id",
  verifyToken,
  requirePermission("delete_universities"),
  universityController.deleteUniversity
);

// 6. Hard / Permanent Delete University (requires delete_universities)
router.delete(
  "/hardDeleteUniversity/:id",
  verifyToken,
  requirePermission("delete_universities"),
  universityController.hardDeleteUniversity
);

// 7. Restore Soft-Deleted University (requires edit_universities)
router.patch(
  "/restoreUniversity/:id",
  verifyToken,
  requirePermission("edit_universities"),
  universityController.restoreUniversity
);
router.put(
  "/restoreUniversity/:id",
  verifyToken,
  requirePermission("edit_universities"),
  universityController.restoreUniversity
);

module.exports = router;
