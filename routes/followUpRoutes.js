// ==========================================
// FOLLOW-UP ROUTES (MVC)
// Strict token verification & role authorization
// Prefix: /api/follow-ups
// ==========================================

const express = require("express");
const router = express.Router();
const followUpController = require("../controllers/followUpController");
const { verifyToken } = require("../middlewares/authMiddleware");

// 1. Dashboard Statistics
router.get("/dashboard/stats", verifyToken, followUpController.getDashboardStats);

// 2. Manual / Scheduled Reminder Trigger
router.post("/process-reminders", verifyToken, followUpController.triggerRemindersManually);

// 3. Counsellor: Tasks Assigned to Me
router.get("/assigned-to-me", verifyToken, followUpController.getAssignedToMe);

// 4. Student: Tasks for Specific Student
router.get("/student/:studentId", verifyToken, followUpController.getStudentFollowUps);

// 5. Create Follow-up Task
router.post("/", verifyToken, followUpController.createFollowUp);

// 6. Complete Follow-up Task
router.patch("/:id/complete", verifyToken, followUpController.completeFollowUp);

// 7. Cancel Follow-up Task
router.patch("/:id/cancel", verifyToken, followUpController.cancelFollowUp);

// 8. Reschedule Follow-up Task
router.patch("/:id/reschedule", verifyToken, followUpController.rescheduleFollowUp);

// 9. Get Single Task by ID
router.get("/:id", verifyToken, followUpController.getFollowUpById);

// 10. Update Task Details
router.patch("/:id", verifyToken, followUpController.updateFollowUp);
router.put("/:id", verifyToken, followUpController.updateFollowUp);

// 11. Get All Tasks (with search, filter & pagination)
router.get("/", verifyToken, followUpController.getAllFollowUps);

module.exports = router;
