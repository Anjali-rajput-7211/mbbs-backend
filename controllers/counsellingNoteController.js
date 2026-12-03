// ==========================================
// COUNSELLING NOTE CONTROLLER (MVC)
// Beginner-friendly, Clean & Modular Architecture
// Adheres strictly to AGENTS.md rules
// ==========================================

const CounsellingNote = require("../models/CounsellingNote");
const CounsellingSession = require("../models/CounsellingSession");
const CounsellingRequest = require("../models/CounsellingRequest");
const Appointment = require("../models/Appointment");
const CounsellingAssignment = require("../models/CounsellingAssignment");

// Allowed categories and visibilities
const ALLOWED_CATEGORIES = ["academic", "budget", "preferences", "follow_up", "general"];
const ALLOWED_VISIBILITY = ["internal", "student_visible"];

// Helper to resolve session document from either CounsellingSession or Appointment ID
const resolveSession = async (sessionId, counsellingRequestId) => {
  let appointmentId = null;

  // 1. Try finding direct CounsellingSession
  let session = await CounsellingSession.findById(sessionId);
  if (session) return { session, appointmentId: null };

  // 2. Try finding as Appointment
  const appt = await Appointment.findById(sessionId);
  if (appt) {
    appointmentId = appt._id;
    if (appt.session) {
      session = await CounsellingSession.findById(appt.session);
    }
    if (!session) {
      session = await CounsellingSession.findOne({
        counsellingRequest: appt.counsellingRequest,
        counsellor: appt.counsellor,
        isDeleted: false,
      });
    }
    if (!session) {
      const year = new Date().getFullYear();
      const count = await CounsellingSession.countDocuments();
      session = await CounsellingSession.create({
        sessionNumber: `CS-${year}-${String(count + 1).padStart(4, "0")}`,
        counsellingRequest: appt.counsellingRequest,
        student: appt.student,
        counsellor: appt.counsellor,
        title: "MBBS Counselling Case",
        status: "active",
      });
      appt.session = session._id;
      await appt.save();
    }
    return { session, appointmentId };
  }

  // 3. Fallback: if only counsellingRequestId is given, find/create session
  if (counsellingRequestId) {
    session = await CounsellingSession.findOne({ counsellingRequest: counsellingRequestId, isDeleted: false });
    if (session) return { session, appointmentId: null };
  }

  return { session: null, appointmentId: null };
};

// ==========================================
// 1. CREATE COUNSELLING NOTE
// POST /api/counselling-notes
// ==========================================
exports.createNote = async (req, res) => {
  try {
    const { session, counsellingRequest, visibility, category, content } = req.body;

    // 1. Role Check: Students must NEVER author notes
    const isStudent =
      req.userRole === "student" ||
      req.userRole === "user" ||
      req.user.role === "student" ||
      req.user.role === "user";

    if (isStudent) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Students are not permitted to author counselling notes.",
      });
    }

    // 2. Validate note content
    if (!content || !content.trim()) {
      return res.status(400).json({
        success: false,
        message: "Note content is required.",
      });
    }

    if (content.trim().length > 10000) {
      return res.status(400).json({
        success: false,
        message: "Note content cannot exceed 10,000 characters.",
      });
    }

    // 3. Validate category and visibility
    const validCategory = ALLOWED_CATEGORIES.includes(category) ? category : "general";
    const validVisibility = ALLOWED_VISIBILITY.includes(visibility) ? visibility : "internal";

    // 4. Resolve session
    if (!session) {
      return res.status(400).json({
        success: false,
        message: "Session reference ID is required.",
      });
    }

    const { session: sessionDoc, appointmentId } = await resolveSession(session, counsellingRequest);
    if (!sessionDoc) {
      return res.status(404).json({
        success: false,
        message: "Counselling session or appointment record not found.",
      });
    }

    // Verify session belongs to counsellingRequest if supplied
    if (counsellingRequest && sessionDoc.counsellingRequest.toString() !== counsellingRequest.toString()) {
      return res.status(400).json({
        success: false,
        message: "Supplied counsellingRequest does not match the session's parent request.",
      });
    }

    // 5. Counsellor authorization check
    const isSuperAdmin =
      req.userRole === "superAdmin" ||
      req.user.role === "superAdmin" ||
      req.user.isSuperAdmin === true;

    if (!isSuperAdmin) {
      const isCounsellorRole = req.user.role === "counsellor";
      if (isCounsellorRole) {
        // Verify this counsellor is assigned to this session or request
        const isDirectCounsellor = sessionDoc.counsellor?.toString() === req.userId.toString();
        const activeAssignment = await CounsellingAssignment.findOne({
          counsellingRequest: sessionDoc.counsellingRequest,
          counsellor: req.userId,
          status: "active",
        });

        if (!isDirectCounsellor && !activeAssignment) {
          return res.status(403).json({
            success: false,
            message: "Forbidden: You are not assigned to this student's counselling session.",
          });
        }
      }
    }

    // 6. Create Note - Author is ALWAYS req.userId (authoritative auth)
    // Rule 6: Note can optionally link to a specific appointment
    const newNote = await CounsellingNote.create({
      session: sessionDoc._id,
      appointment: appointmentId || req.body.appointment || undefined,
      counsellingRequest: sessionDoc.counsellingRequest,
      author: req.userId,
      visibility: validVisibility,
      category: validCategory,
      content: content.trim(),
    });

    const populatedNote = await CounsellingNote.findById(newNote._id).populate(
      "author",
      "name email role avatar qualification specialization"
    );

    return res.status(201).json({
      success: true,
      message: "Counselling note recorded successfully.",
      data: populatedNote,
    });
  } catch (error) {
    console.error("Create counselling note error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to create counselling note.",
      error: error.message,
    });
  }
};

// ==========================================
// 2. GET SESSION NOTES
// GET /api/counselling-notes/session/:sessionId
// ==========================================
exports.getSessionNotes = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { category, visibility, page = 1, limit = 50 } = req.query;

    const { session: sessionDoc, appointmentId } = await resolveSession(sessionId);

    // 1. Determine user role & permissions
    const isStudent =
      req.userRole === "student" ||
      req.userRole === "user" ||
      req.user.role === "student" ||
      req.user.role === "user";

    const isSuperAdmin =
      req.userRole === "superAdmin" ||
      req.user.role === "superAdmin" ||
      req.user.isSuperAdmin === true;

    // 2. Student Privacy Guard
    if (isStudent) {
      if (sessionDoc && sessionDoc.student?.toString() !== req.userId.toString()) {
        return res.status(403).json({
          success: false,
          message: "Forbidden: You cannot access session notes belonging to another student.",
        });
      }
    }

    // 3. Counsellor Assignment Guard
    if (!isStudent && !isSuperAdmin && req.user.role === "counsellor") {
      if (sessionDoc) {
        const isAssigned = sessionDoc.counsellor?.toString() === req.userId.toString();
        const activeAssignment = await CounsellingAssignment.findOne({
          counsellingRequest: sessionDoc.counsellingRequest,
          counsellor: req.userId,
        });

        if (!isAssigned && !activeAssignment) {
          return res.status(403).json({
            success: false,
            message: "Forbidden: You are not authorized to view notes for this session.",
          });
        }
      }
    }

    // 4. Build query
    const targetSessionId = sessionDoc ? sessionDoc._id : sessionId;
    const query = {
      $or: [
        { session: targetSessionId },
        { session: sessionId },
        { appointment: sessionId },
      ],
      isDeleted: { $ne: true },
    };

    // STRICT PRIVACY: Student can ONLY EVER receive student_visible notes
    if (isStudent) {
      query.visibility = "student_visible";
    } else if (visibility && visibility !== "all" && ALLOWED_VISIBILITY.includes(visibility)) {
      query.visibility = visibility;
    }

    if (category && category !== "all" && ALLOWED_CATEGORIES.includes(category)) {
      query.category = category;
    }

    // 5. Execute paginated query
    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 50;
    const skip = (pageNum - 1) * limitNum;

    const [notes, total] = await Promise.all([
      CounsellingNote.find(query)
        .populate("author", "name email role avatar qualification specialization")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      CounsellingNote.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      message: "Counselling notes retrieved successfully.",
      count: notes.length,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum) || 1,
      data: notes,
    });
  } catch (error) {
    console.error("Get session notes error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve counselling notes.",
      error: error.message,
    });
  }
};

// ==========================================
// 3. GET COUNSELLING REQUEST NOTES
// GET /api/counselling-notes/request/:requestId
// ==========================================
exports.getRequestNotes = async (req, res) => {
  try {
    const { requestId } = req.params;
    const { category, visibility, page = 1, limit = 50 } = req.query;

    const requestDoc = await CounsellingRequest.findById(requestId);
    if (!requestDoc) {
      return res.status(404).json({
        success: false,
        message: "Counselling request not found.",
      });
    }

    const isStudent =
      req.userRole === "student" ||
      req.userRole === "user" ||
      req.user.role === "student" ||
      req.user.role === "user";

    // Student privacy
    if (isStudent && requestDoc.student.toString() !== req.userId.toString()) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You cannot access notes for another candidate's request.",
      });
    }

    const query = {
      counsellingRequest: requestId,
      isDeleted: { $ne: true },
    };

    if (isStudent) {
      query.visibility = "student_visible";
    } else if (visibility && visibility !== "all" && ALLOWED_VISIBILITY.includes(visibility)) {
      query.visibility = visibility;
    }

    if (category && category !== "all" && ALLOWED_CATEGORIES.includes(category)) {
      query.category = category;
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 50;
    const skip = (pageNum - 1) * limitNum;

    const [notes, total] = await Promise.all([
      CounsellingNote.find(query)
        .populate("author", "name email role avatar qualification specialization")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      CounsellingNote.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      message: "Request counselling notes retrieved successfully.",
      count: notes.length,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum) || 1,
      data: notes,
    });
  } catch (error) {
    console.error("Get request notes error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve request notes.",
      error: error.message,
    });
  }
};

// ==========================================
// 4. UPDATE NOTE
// PATCH /api/counselling-notes/:noteId
// ==========================================
exports.updateNote = async (req, res) => {
  try {
    const { noteId } = req.params;
    const { content, category, visibility } = req.body;

    // 1. Student block
    const isStudent =
      req.userRole === "student" ||
      req.userRole === "user" ||
      req.user.role === "student" ||
      req.user.role === "user";

    if (isStudent) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Students are not permitted to edit counselling notes.",
      });
    }

    // 2. Find note
    const note = await CounsellingNote.findById(noteId);
    if (!note || note.isDeleted) {
      return res.status(404).json({
        success: false,
        message: "Counselling note not found.",
      });
    }

    // 3. Authorization check
    const isSuperAdmin =
      req.userRole === "superAdmin" ||
      req.user.role === "superAdmin" ||
      req.user.isSuperAdmin === true;

    const isAuthor = note.author.toString() === req.userId.toString();
    const isAdmin = req.user.role === "admin";

    if (!isSuperAdmin && !isAuthor && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You are only permitted to edit notes authored by yourself.",
      });
    }

    // 4. Apply updates
    if (content !== undefined) {
      if (!content.trim()) {
        return res.status(400).json({
          success: false,
          message: "Note content cannot be empty.",
        });
      }
      if (content.trim().length > 10000) {
        return res.status(400).json({
          success: false,
          message: "Note content exceeds maximum 10,000 characters.",
        });
      }
      note.content = content.trim();
    }

    if (category !== undefined && ALLOWED_CATEGORIES.includes(category)) {
      note.category = category;
    }

    if (visibility !== undefined && ALLOWED_VISIBILITY.includes(visibility)) {
      note.visibility = visibility;
    }

    note.editedAt = new Date();
    await note.save();

    const updatedNote = await CounsellingNote.findById(note._id).populate(
      "author",
      "name email role avatar qualification specialization"
    );

    return res.status(200).json({
      success: true,
      message: "Counselling note updated successfully.",
      data: updatedNote,
    });
  } catch (error) {
    console.error("Update note error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update counselling note.",
      error: error.message,
    });
  }
};

// ==========================================
// 5. DELETE NOTE
// DELETE /api/counselling-notes/:noteId
// ==========================================
exports.deleteNote = async (req, res) => {
  try {
    const { noteId } = req.params;

    // 1. Student block
    const isStudent =
      req.userRole === "student" ||
      req.userRole === "user" ||
      req.user.role === "student" ||
      req.user.role === "user";

    if (isStudent) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Students cannot delete counselling notes.",
      });
    }

    const note = await CounsellingNote.findById(noteId);
    if (!note || note.isDeleted) {
      return res.status(404).json({
        success: false,
        message: "Counselling note not found.",
      });
    }

    const isSuperAdmin =
      req.userRole === "superAdmin" ||
      req.user.role === "superAdmin" ||
      req.user.isSuperAdmin === true;

    const isAuthor = note.author.toString() === req.userId.toString();
    const isAdmin = req.user.role === "admin";

    if (!isSuperAdmin && !isAdmin && !isAuthor) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You are not authorized to delete this note.",
      });
    }

    // Soft delete for audit integrity
    note.isDeleted = true;
    note.deletedAt = new Date();
    note.deletedBy = req.userId;
    await note.save();

    return res.status(200).json({
      success: true,
      message: "Counselling note deleted successfully.",
      data: { noteId: note._id },
    });
  } catch (error) {
    console.error("Delete note error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete counselling note.",
      error: error.message,
    });
  }
};

