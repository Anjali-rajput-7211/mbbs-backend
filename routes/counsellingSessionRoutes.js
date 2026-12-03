// ==========================================
// COUNSELLING SESSION (CASE) ROUTES (MVC)
// Prefix: /api/counselling-sessions
// ==========================================

const express = require("express");
const router = express.Router();
const counsellingSessionController = require("../controllers/counsellingSessionController");
const { verifyToken } = require("../middlewares/authMiddleware");

// 1. Dashboard statistics
router.get("/dashboard/stats", verifyToken, counsellingSessionController.getDashboardStats);

// 2. Create case
router.post("/", verifyToken, counsellingSessionController.createSession);

// 3. Update status
router.patch("/:id/status", verifyToken, counsellingSessionController.updateSessionStatus);

// 4. Update details
router.patch("/:id", verifyToken, counsellingSessionController.updateSessionDetails);
router.put("/:id", verifyToken, counsellingSessionController.updateSessionDetails);

// 5. Get single case dossier
router.get("/:id", verifyToken, counsellingSessionController.getSessionById);

// 6. Get all cases (with filters & pagination)
router.get("/", verifyToken, counsellingSessionController.getAllSessions);

module.exports = router;
