// ==========================================
// COUNSELLING NOTE ROUTES (MVC)
// Strict Role-based access control and token verification
// ==========================================

const express = require("express");
const router = express.Router();
const counsellingNoteController = require("../controllers/counsellingNoteController");
const { verifyToken } = require("../middlewares/authMiddleware");

// 1. Create Note (Counsellor / Admin)
router.post(
  "/api/counselling-notes",
  verifyToken,
  counsellingNoteController.createNote
);

// 2. Get Notes for Session (Role-scoped visibility)
router.get(
  "/api/counselling-notes/session/:sessionId",
  verifyToken,
  counsellingNoteController.getSessionNotes
);

// 3. Get Notes for Counselling Request
router.get(
  "/api/counselling-notes/request/:requestId",
  verifyToken,
  counsellingNoteController.getRequestNotes
);

// 4. Update Note (Author / Authorized Admin)
router.patch(
  "/api/counselling-notes/:noteId",
  verifyToken,
  counsellingNoteController.updateNote
);

// 5. Delete Note (Author / Authorized Admin)
router.delete(
  "/api/counselling-notes/:noteId",
  verifyToken,
  counsellingNoteController.deleteNote
);

module.exports = router;

