const express = require("express");
const router = express.Router();
const academicController = require("../controllers/academicController");
const { verifyToken, requirePermission } = require("../middlewares/authMiddleware");

// Helper middleware: Checks specific view permission if the user is staff/admin
const checkStreamView = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return verifyToken(req, res, () => {
      if (req.userRole === "admin") {
        return requirePermission("view_streams")(req, res, next);
      }
      return next();
    });
  }
  return next();
};

const checkDegreeView = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return verifyToken(req, res, () => {
      if (req.userRole === "admin") {
        return requirePermission("view_degrees")(req, res, next);
      }
      return next();
    });
  }
  return next();
};

const checkSpecView = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return verifyToken(req, res, () => {
      if (req.userRole === "admin") {
        return requirePermission("view_specializations")(req, res, next);
      }
      return next();
    });
  }
  return next();
};

const checkCourseView = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return verifyToken(req, res, () => {
      if (req.userRole === "admin") {
        return requirePermission("view_courses")(req, res, next);
      }
      return next();
    });
  }
  return next();
};

// ==========================================
// 1. STREAM ROUTES
// ==========================================
// Read All
router.get("/getAllStreams", checkStreamView, academicController.getAllStreams);
router.get("/api/streams", checkStreamView, academicController.getAllStreams);

// Read Single by ID
router.get("/getStreamById/:id", checkStreamView, academicController.getStreamById);
router.get("/api/streams/:id", checkStreamView, academicController.getStreamById);

// Create
router.post("/addStream", verifyToken, requirePermission("create_streams"), academicController.addStream);
router.post("/api/streams", verifyToken, requirePermission("create_streams"), academicController.addStream);

// Update
router.put("/updateStream/:id", verifyToken, requirePermission("edit_streams"), academicController.updateStream);
router.put("/api/streams/:id", verifyToken, requirePermission("edit_streams"), academicController.updateStream);

// Status Toggle
router.patch("/updateStreamStatus/:id", verifyToken, requirePermission("edit_streams"), academicController.updateStreamStatus);
router.patch("/api/streams/:id/status", verifyToken, requirePermission("edit_streams"), academicController.updateStreamStatus);

// Soft Delete
router.delete("/deleteStream/:id", verifyToken, requirePermission("delete_streams"), academicController.deleteStream);
router.delete("/api/streams/:id", verifyToken, requirePermission("delete_streams"), academicController.deleteStream);

// Permanent Hard Delete
router.delete("/hardDeleteStream/:id", verifyToken, requirePermission("delete_streams"), academicController.hardDeleteStream);

// Restore from Trash
router.patch("/restoreStream/:id", verifyToken, requirePermission("edit_streams"), academicController.restoreStream);
router.put("/restoreStream/:id", verifyToken, requirePermission("edit_streams"), academicController.restoreStream);

// ==========================================
// 2. DEGREE ROUTES
// ==========================================
// Read All
router.get("/getAllDegrees", checkDegreeView, academicController.getAllDegrees);
router.get("/api/degrees", checkDegreeView, academicController.getAllDegrees);

// Read Single by ID
router.get("/getDegreeById/:id", checkDegreeView, academicController.getDegreeById);
router.get("/api/degrees/:id", checkDegreeView, academicController.getDegreeById);

// Create
router.post("/addDegree", verifyToken, requirePermission("create_degrees"), academicController.addDegree);
router.post("/api/degrees", verifyToken, requirePermission("create_degrees"), academicController.addDegree);

// Update
router.put("/updateDegree/:id", verifyToken, requirePermission("edit_degrees"), academicController.updateDegree);
router.put("/api/degrees/:id", verifyToken, requirePermission("edit_degrees"), academicController.updateDegree);

// Status Toggle
router.patch("/updateDegreeStatus/:id", verifyToken, requirePermission("edit_degrees"), academicController.updateDegreeStatus);
router.patch("/api/degrees/:id/status", verifyToken, requirePermission("edit_degrees"), academicController.updateDegreeStatus);

// Soft Delete
router.delete("/deleteDegree/:id", verifyToken, requirePermission("delete_degrees"), academicController.deleteDegree);
router.delete("/api/degrees/:id", verifyToken, requirePermission("delete_degrees"), academicController.deleteDegree);

// Permanent Hard Delete
router.delete("/hardDeleteDegree/:id", verifyToken, requirePermission("delete_degrees"), academicController.hardDeleteDegree);

// Restore from Trash
router.patch("/restoreDegree/:id", verifyToken, requirePermission("edit_degrees"), academicController.restoreDegree);
router.put("/restoreDegree/:id", verifyToken, requirePermission("edit_degrees"), academicController.restoreDegree);

// ==========================================
// 3. COURSE ROUTES
// ==========================================
// Read All
router.get("/getAllCourses", checkCourseView, academicController.getAllCourses);
router.get("/api/courses", checkCourseView, academicController.getAllCourses);

// Read Single by ID
router.get("/getCourseById/:id", checkCourseView, academicController.getCourseById);
router.get("/api/courses/:id", checkCourseView, academicController.getCourseById);

// Get Course Specializations
router.get("/getCourseSpecializations/:id", checkCourseView, academicController.getCourseSpecializations);
router.get("/api/courses/:id/specializations", checkCourseView, academicController.getCourseSpecializations);

// Create
router.post("/addCourse", verifyToken, requirePermission("create_courses"), academicController.addCourse);
router.post("/api/courses", verifyToken, requirePermission("create_courses"), academicController.addCourse);

// Update
router.put("/updateCourse/:id", verifyToken, requirePermission("edit_courses"), academicController.updateCourse);
router.put("/api/courses/:id", verifyToken, requirePermission("edit_courses"), academicController.updateCourse);

// Status Toggle
router.patch("/updateCourseStatus/:id", verifyToken, requirePermission("edit_courses"), academicController.updateCourseStatus);
router.patch("/api/courses/:id/status", verifyToken, requirePermission("edit_courses"), academicController.updateCourseStatus);

// Soft Delete
router.delete("/deleteCourse/:id", verifyToken, requirePermission("delete_courses"), academicController.deleteCourse);
router.delete("/api/courses/:id", verifyToken, requirePermission("delete_courses"), academicController.deleteCourse);

// Permanent Hard Delete
router.delete("/hardDeleteCourse/:id", verifyToken, requirePermission("delete_courses"), academicController.hardDeleteCourse);

// Restore from Trash
router.patch("/restoreCourse/:id", verifyToken, requirePermission("edit_courses"), academicController.restoreCourse);
router.put("/restoreCourse/:id", verifyToken, requirePermission("edit_courses"), academicController.restoreCourse);

// ==========================================
// 4. SPECIALIZATION ROUTES
// ==========================================
// Read All
router.get("/getAllSpecializations", checkSpecView, academicController.getAllSpecializations);
router.get("/api/specializations", checkSpecView, academicController.getAllSpecializations);

// Read Single by ID
router.get("/getSpecializationById/:id", checkSpecView, academicController.getSpecializationById);
router.get("/api/specializations/:id", checkSpecView, academicController.getSpecializationById);

// Create
router.post("/addSpecialization", verifyToken, requirePermission("create_specializations"), academicController.addSpecialization);
router.post("/api/specializations", verifyToken, requirePermission("create_specializations"), academicController.addSpecialization);

// Update
router.put("/updateSpecialization/:id", verifyToken, requirePermission("edit_specializations"), academicController.updateSpecialization);
router.put("/api/specializations/:id", verifyToken, requirePermission("edit_specializations"), academicController.updateSpecialization);

// Status Toggle
router.patch("/updateSpecializationStatus/:id", verifyToken, requirePermission("edit_specializations"), academicController.updateSpecializationStatus);
router.patch("/api/specializations/:id/status", verifyToken, requirePermission("edit_specializations"), academicController.updateSpecializationStatus);

// Soft Delete
router.delete("/deleteSpecialization/:id", verifyToken, requirePermission("delete_specializations"), academicController.deleteSpecialization);
router.delete("/api/specializations/:id", verifyToken, requirePermission("delete_specializations"), academicController.deleteSpecialization);

// Permanent Hard Delete
router.delete("/hardDeleteSpecialization/:id", verifyToken, requirePermission("delete_specializations"), academicController.hardDeleteSpecialization);

// Restore from Trash
router.patch("/restoreSpecialization/:id", verifyToken, requirePermission("edit_specializations"), academicController.restoreSpecialization);
router.put("/restoreSpecialization/:id", verifyToken, requirePermission("edit_specializations"), academicController.restoreSpecialization);

module.exports = router;
