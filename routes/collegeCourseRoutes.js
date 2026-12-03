const express = require("express");
const router = express.Router();
const collegeCourseController = require("../controllers/collegeCourseController");
const { verifyToken, requirePermission } = require("../middlewares/authMiddleware");

// ==========================================
// COLLEGE COURSE MANAGEMENT ROUTES
// MVC Architecture: routes -> controller
// ==========================================

// ------------------------------------------
// 1. PUBLIC / STUDENT / COUNSELLOR ROUTES
// View active courses offered by a college, or colleges offering a course
// ------------------------------------------
router.get("/api/college-courses/college/:collegeId", collegeCourseController.getCoursesByCollege);
router.get("/api/college-courses/course/:courseId", collegeCourseController.getCollegesByCourse);

// ------------------------------------------
// 2. ADMIN KPI STATS & ANALYTICS
// ------------------------------------------
router.get(
  "/api/admin/college-courses/stats",
  verifyToken,
  requirePermission("collegeCourses.view"),
  collegeCourseController.getCollegeCourseStats
);

// ------------------------------------------
// 3. ADMIN LIST & SEARCH WITH PAGINATION
// ------------------------------------------
router.get(
  "/api/admin/college-courses",
  verifyToken,
  requirePermission("collegeCourses.view"),
  collegeCourseController.getAllCollegeCourses
);
router.get(
  "/api/college-courses",
  verifyToken,
  requirePermission("collegeCourses.view"),
  collegeCourseController.getAllCollegeCourses
);

// ------------------------------------------
// 4. ADMIN GET SINGLE RECORD BY ID
// ------------------------------------------
router.get(
  "/api/admin/college-courses/:id",
  verifyToken,
  requirePermission("collegeCourses.view"),
  collegeCourseController.getCollegeCourseById
);
router.get(
  "/api/college-courses/:id",
  verifyToken,
  requirePermission("collegeCourses.view"),
  collegeCourseController.getCollegeCourseById
);

// ------------------------------------------
// 5. CREATE NEW COLLEGE COURSE MAPPING
// ------------------------------------------
router.post(
  "/api/admin/college-courses",
  verifyToken,
  requirePermission("collegeCourses.create"),
  collegeCourseController.createCollegeCourse
);
router.post(
  "/api/college-courses",
  verifyToken,
  requirePermission("collegeCourses.create"),
  collegeCourseController.createCollegeCourse
);

// ------------------------------------------
// 6. UPDATE EXISTING COLLEGE COURSE
// ------------------------------------------
router.put(
  "/api/admin/college-courses/:id",
  verifyToken,
  requirePermission("collegeCourses.edit"),
  collegeCourseController.updateCollegeCourse
);
router.patch(
  "/api/admin/college-courses/:id",
  verifyToken,
  requirePermission("collegeCourses.edit"),
  collegeCourseController.updateCollegeCourse
);
router.put(
  "/api/college-courses/:id",
  verifyToken,
  requirePermission("collegeCourses.edit"),
  collegeCourseController.updateCollegeCourse
);

// ------------------------------------------
// 7. TOGGLE STATUS (ACTIVE / INACTIVE)
// ------------------------------------------
router.patch(
  "/api/admin/college-courses/:id/status",
  verifyToken,
  requirePermission("collegeCourses.edit"),
  collegeCourseController.toggleCollegeCourseStatus
);

// ------------------------------------------
// 8. DELETE (SOFT DELETE)
// ------------------------------------------
router.delete(
  "/api/admin/college-courses/:id",
  verifyToken,
  requirePermission("collegeCourses.delete"),
  collegeCourseController.deleteCollegeCourse
);
router.delete(
  "/api/college-courses/:id",
  verifyToken,
  requirePermission("collegeCourses.delete"),
  collegeCourseController.deleteCollegeCourse
);

module.exports = router;
