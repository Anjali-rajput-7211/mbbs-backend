const express = require("express");
const router = express.Router();
const collegeController = require("../controllers/collegeController");
const { verifyToken, requirePermission } = require("../middlewares/authMiddleware");

// Helper middleware: Checks view permission if user is an admin
const checkViewPermission = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return verifyToken(req, res, () => {
      if (req.userRole === "admin") {
        return requirePermission("view_colleges")(req, res, next);
      }
      return next();
    });
  }
  return next();
};

// ==========================================
// COLLEGE DIRECTORY CRUD ROUTES
// Protected by token and granular permissions
// ==========================================

// 1. Read All (requires view_colleges for staff)
router.get("/getAllColleges", checkViewPermission, collegeController.getAllColleges);
router.get("/getAllCollege", checkViewPermission, collegeController.getAllColleges);
router.get("/api/colleges", checkViewPermission, collegeController.getAllColleges);

// 2. Read Single College by ID
router.get("/getCollegeById/:id", checkViewPermission, collegeController.getCollegeById);
router.get("/api/colleges/:id", checkViewPermission, collegeController.getCollegeById);

// 2.1 Get Courses offered by College
router.get("/api/colleges/:id/courses", checkViewPermission, collegeController.getCollegeCourses);
router.get("/getCollegeCourses/:id", checkViewPermission, collegeController.getCollegeCourses);

// 3. Create College (requires create_colleges / add_colleges)
router.post(
  "/addCollege",
  verifyToken,
  requirePermission("create_colleges"),
  collegeController.addCollege
);
router.post(
  "/api/colleges",
  verifyToken,
  requirePermission("create_colleges"),
  collegeController.addCollege
);

// 4. Update College (requires edit_colleges)
router.put(
  "/updateCollege/:id",
  verifyToken,
  requirePermission("edit_colleges"),
  collegeController.updateCollege
);
router.put(
  "/api/colleges/:id",
  verifyToken,
  requirePermission("edit_colleges"),
  collegeController.updateCollege
);

// 4.1 Update / Toggle College Status (Activate / Deactivate)
router.patch(
  "/updateCollegeStatus/:id",
  verifyToken,
  requirePermission("edit_colleges"),
  collegeController.updateCollegeStatus
);
router.patch(
  "/api/colleges/:id/status",
  verifyToken,
  requirePermission("edit_colleges"),
  collegeController.updateCollegeStatus
);

// 5. Delete College (requires delete_colleges)
router.delete(
  "/deleteCollege/:id",
  verifyToken,
  requirePermission("delete_colleges"),
  collegeController.deleteCollege
);
router.delete(
  "/api/colleges/:id",
  verifyToken,
  requirePermission("delete_colleges"),
  collegeController.deleteCollege
);

// 6. Hard / Permanent Delete College (requires delete_colleges)
router.delete(
  "/hardDeleteCollege/:id",
  verifyToken,
  requirePermission("delete_colleges"),
  collegeController.hardDeleteCollege
);

// 7. Restore Soft-Deleted College (requires edit_colleges)
router.patch(
  "/restoreCollege/:id",
  verifyToken,
  requirePermission("edit_colleges"),
  collegeController.restoreCollege
);
router.put(
  "/restoreCollege/:id",
  verifyToken,
  requirePermission("edit_colleges"),
  collegeController.restoreCollege
);

module.exports = router;
