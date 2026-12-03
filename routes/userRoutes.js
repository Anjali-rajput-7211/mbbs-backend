const express = require("express");
const router = express.Router();
const userController = require("../controllers/userController");
const { verifyToken, requirePermission } = require("../middlewares/authMiddleware");

// ==========================================
// STUDENT / CANDIDATE CRUD ROUTES
// Protected by token and granular permissions
// ==========================================

// 1. Read All (requires view_students)
router.get(
  "/getAllStudent",
  verifyToken,
  requirePermission("view_students"),
  userController.getAllStudents
);
router.get(
  "/getAllStudents",
  verifyToken,
  requirePermission("view_students"),
  userController.getAllStudents
);

// 2. Read Single Student by ID (requires view_students)
router.get(
  "/getStudentById/:id",
  verifyToken,
  requirePermission("view_students"),
  userController.getStudentById
);

// 3. Create Student (requires create_students / add_students)
router.post(
  "/addStudent",
  verifyToken,
  requirePermission("create_students"),
  userController.addStudent
);

// 4. Update Student (requires edit_students)
router.put(
  "/updateStudent/:id",
  verifyToken,
  requirePermission("edit_students"),
  userController.updateStudent
);

// 5. Delete Student (requires delete_students)
router.delete(
  "/deleteStudent/:id",
  verifyToken,
  requirePermission("delete_students"),
  userController.deleteStudent
);

// 6. Hard / Permanent Delete Student (requires delete_students)
router.delete(
  "/hardDeleteStudent/:id",
  verifyToken,
  requirePermission("delete_students"),
  userController.hardDeleteStudent
);

// 7. Restore Soft-Deleted Student (requires edit_students)
router.patch(
  "/restoreStudent/:id",
  verifyToken,
  requirePermission("edit_students"),
  userController.restoreStudent
);
router.put(
  "/restoreStudent/:id",
  verifyToken,
  requirePermission("edit_students"),
  userController.restoreStudent
);

// 8. Logged-in Student's Own Profile (Real DB Data)
router.get("/getMyProfile", verifyToken, userController.getMyProfile);
router.put("/updateMyProfile", verifyToken, userController.updateMyProfile);
router.put("/changeMyPassword", verifyToken, userController.changeMyPassword);

// Aliases for standard API naming
router.get("/api/user/profile", verifyToken, userController.getMyProfile);
router.put("/api/user/profile", verifyToken, userController.updateMyProfile);
router.put("/api/user/change-password", verifyToken, userController.changeMyPassword);

module.exports = router;

