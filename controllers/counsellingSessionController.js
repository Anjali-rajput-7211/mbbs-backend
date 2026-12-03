// ==========================================
// COUNSELLING SESSION (CASE) CONTROLLER (MVC)
// Manages the overall counselling case lifecycle between a candidate
// and their assigned admissions counsellor.
// Separate and decoupled from individual scheduled Appointments.
// ==========================================

const CounsellingSession = require("../models/CounsellingSession");
const CounsellingRequest = require("../models/CounsellingRequest");
const CounsellingAssignment = require("../models/CounsellingAssignment");
const Appointment = require("../models/Appointment");
const CounsellingNote = require("../models/CounsellingNote");
const FollowUp = require("../models/FollowUp");
const User = require("../models/User");

// Helper to check if caller is student
const isStudentUser = (req) => {
  const role = String(req.userRole || req.user?.role || "").toLowerCase();
  return role === "student" || role === "user";
};

// Helper to generate unique session number
const generateSessionNumber = async () => {
  const year = new Date().getFullYear();
  const count = await CounsellingSession.countDocuments();
  return `CS-${year}-${String(count + 1).padStart(4, "0")}`;
};

// ==========================================
// 1. CREATE COUNSELLING CASE / SESSION
// POST /api/counselling-sessions
// ==========================================
exports.createSession = async (req, res) => {
  try {
    if (isStudentUser(req)) {
      return res.status(403).json({
        success: false,
        message: "Students cannot create counselling cases directly",
      });
    }

    const {
      counsellingRequest: requestId,
      counsellor: counsellorId,
      title,
      description,
      priority = "normal",
    } = req.body;

    if (!requestId) {
      return res.status(400).json({
        success: false,
        message: "Counselling request reference is required",
      });
    }

    const requestDoc = await CounsellingRequest.findById(requestId);
    if (!requestDoc || requestDoc.isDeleted) {
      return res.status(404).json({
        success: false,
        message: "Counselling request not found",
      });
    }

    // Determine counsellor
    let targetCounsellor = counsellorId;
    if (!targetCounsellor) {
      const activeAssign = await CounsellingAssignment.findOne({
        counsellingRequest: requestId,
        status: "active",
      });
      targetCounsellor = activeAssign ? activeAssign.counsellor : req.userId;
    }

    const sessionNumber = await generateSessionNumber();
    const newSession = await CounsellingSession.create({
      sessionNumber,
      counsellingRequest: requestId,
      student: requestDoc.student,
      counsellor: targetCounsellor,
      title: title && title.trim() ? title.trim() : `Counselling Case: ${requestDoc.requestNumber}`,
      description: description ? description.trim() : "",
      status: "active",
      priority: ["low", "normal", "high", "urgent"].includes(priority) ? priority : "normal",
      startedAt: new Date(),
      history: [
        {
          action: "case_opened",
          performedBy: req.userId,
          performedAt: new Date(),
          details: `Counselling case ${sessionNumber} officially opened`,
        },
      ],
    });

    const populated = await CounsellingSession.findById(newSession._id)
      .populate("student", "name email phone neetScore neetRollNumber category domicile")
      .populate("counsellor", "name email phone role")
      .populate("counsellingRequest", "requestNumber status priority academicYear");

    return res.status(201).json({
      success: true,
      message: "Counselling case initialized successfully",
      data: populated,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to create counselling case",
      error: error.message,
    });
  }
};

// ==========================================
// 2. GET ALL COUNSELLING SESSIONS (CASES)
// GET /api/counselling-sessions
// ==========================================
exports.getAllSessions = async (req, res) => {
  try {
    const query = { isDeleted: false };

    // Role-based scoping
    if (isStudentUser(req)) {
      query.student = req.userId;
    } else if (req.userRole === "counsellor") {
      query.counsellor = req.userId;
    }

    const {
      status,
      priority,
      counsellor,
      student,
      search,
      page = 1,
      limit = 10,
    } = req.query;

    if (status && status !== "all") query.status = status;
    if (priority && priority !== "all") query.priority = priority;
    if (counsellor && counsellor !== "all") query.counsellor = counsellor;
    if (student) query.student = student;

    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), "i");
      query.$or = [{ title: searchRegex }, { sessionNumber: searchRegex }, { description: searchRegex }];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const total = await CounsellingSession.countDocuments(query);
    const sessions = await CounsellingSession.find(query)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .populate("student", "name email phone neetScore neetRollNumber category domicile")
      .populate("counsellor", "name email phone role")
      .populate("counsellingRequest", "requestNumber status priority academicYear")
      .lean();

    // Enrich each session with counts of appointments, notes, followUps
    const sessionIds = sessions.map((s) => s._id);
    const [apptCounts, noteCounts, followUpCounts] = await Promise.all([
      Appointment.aggregate([
        { $match: { session: { $in: sessionIds }, isDeleted: false } },
        { $group: { _id: "$session", count: { $sum: 1 } } },
      ]),
      CounsellingNote.aggregate([
        { $match: { session: { $in: sessionIds }, isDeleted: false } },
        { $group: { _id: "$session", count: { $sum: 1 } } },
      ]),
      FollowUp.aggregate([
        { $match: { session: { $in: sessionIds }, isDeleted: false } },
        { $group: { _id: "$session", count: { $sum: 1 } } },
      ]),
    ]);

    const apptMap = new Map(apptCounts.map((a) => [String(a._id), a.count]));
    const noteMap = new Map(noteCounts.map((n) => [String(n._id), n.count]));
    const followUpMap = new Map(followUpCounts.map((f) => [String(f._id), f.count]));

    const enrichedSessions = sessions.map((s) => ({
      ...s,
      totalAppointments: apptMap.get(String(s._id)) || 0,
      totalNotes: noteMap.get(String(s._id)) || 0,
      totalFollowUps: followUpMap.get(String(s._id)) || 0,
    }));

    return res.status(200).json({
      success: true,
      message: "Counselling cases fetched successfully",
      data: enrichedSessions,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch counselling sessions",
      error: error.message,
    });
  }
};

// ==========================================
// 3. GET SINGLE COUNSELLING SESSION (CASE) DOSSIER
// GET /api/counselling-sessions/:id
// ==========================================
exports.getSessionById = async (req, res) => {
  try {
    const { id } = req.params;

    const session = await CounsellingSession.findOne({ _id: id, isDeleted: false })
      .populate("student", "name email phone neetScore neetRollNumber category domicile")
      .populate("counsellor", "name email phone role")
      .populate("history.performedBy", "name email role")
      .populate({
        path: "counsellingRequest",
        populate: [
          { path: "preferredStreams", select: "name code" },
          { path: "preferredCourses", select: "name code" },
        ],
      });

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Counselling case not found",
      });
    }

    // Role authorization check
    if (isStudentUser(req) && String(session.student._id) !== String(req.userId)) {
      return res.status(403).json({
        success: false,
        message: "Access Denied: You can only inspect your own counselling cases",
      });
    }

    // Fetch child Appointments
    const appointments = await Appointment.find({ session: id, isDeleted: false })
      .sort({ scheduledStart: -1 })
      .populate("counsellor", "name email phone");

    // Fetch child Counselling Notes (enforce student_visible for students)
    const noteQuery = { session: id, isDeleted: false };
    if (isStudentUser(req)) {
      noteQuery.visibility = "student_visible";
    }
    const notes = await CounsellingNote.find(noteQuery)
      .sort({ createdAt: -1 })
      .populate("author", "name email role");

    // Fetch child FollowUps (enforce student_visible for students)
    const followUpQuery = { session: id, isDeleted: false };
    if (isStudentUser(req)) {
      followUpQuery.visibility = "student_visible";
    }
    const followUps = await FollowUp.find(followUpQuery)
      .sort({ dueAt: 1 })
      .populate("assignedTo", "name email role");

    return res.status(200).json({
      success: true,
      message: "Counselling case retrieved successfully",
      data: {
        session,
        appointments,
        notes,
        followUps,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve counselling case dossier",
      error: error.message,
    });
  }
};

// ==========================================
// 4. UPDATE CASE LIFECYCLE STATUS
// PATCH /api/counselling-sessions/:id/status
// ==========================================
exports.updateSessionStatus = async (req, res) => {
  try {
    if (isStudentUser(req)) {
      return res.status(403).json({
        success: false,
        message: "Students cannot modify case status",
      });
    }

    const { id } = req.params;
    const { status, summary, outcome, cancellationReason } = req.body;

    const validStatuses = ["active", "in_progress", "on_hold", "completed", "closed", "cancelled"];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Valid values: ${validStatuses.join(", ")}`,
      });
    }

    const session = await CounsellingSession.findOne({ _id: id, isDeleted: false });
    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Counselling case not found",
      });
    }

    const prevStatus = session.status;
    session.status = status;

    if (summary) session.summary = summary.trim();
    if (outcome) session.outcome = outcome.trim();
    if (cancellationReason) session.cancellationReason = cancellationReason.trim();

    if (status === "completed") {
      session.completedAt = new Date();
    } else if (status === "closed") {
      session.closedAt = new Date();
    }

    session.history.push({
      action: "status_change",
      performedBy: req.userId,
      performedAt: new Date(),
      details: `Case status changed from '${prevStatus}' to '${status}'. ${outcome || cancellationReason || ""}`,
    });

    await session.save();

    const updated = await CounsellingSession.findById(id)
      .populate("student", "name email phone")
      .populate("counsellor", "name email role")
      .populate("counsellingRequest", "requestNumber status");

    return res.status(200).json({
      success: true,
      message: `Counselling case updated to ${status}`,
      data: updated,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update case status",
      error: error.message,
    });
  }
};

// ==========================================
// 5. UPDATE SESSION DETAILS (TITLE, PRIORITY, SUMMARY)
// PATCH /api/counselling-sessions/:id
// ==========================================
exports.updateSessionDetails = async (req, res) => {
  try {
    if (isStudentUser(req)) {
      return res.status(403).json({
        success: false,
        message: "Students cannot edit case details",
      });
    }

    const { id } = req.params;
    const { title, description, summary, outcome, priority } = req.body;

    const session = await CounsellingSession.findOne({ _id: id, isDeleted: false });
    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Counselling case not found",
      });
    }

    if (title && title.trim()) session.title = title.trim();
    if (description !== undefined) session.description = description.trim();
    if (summary !== undefined) session.summary = summary.trim();
    if (outcome !== undefined) session.outcome = outcome.trim();
    if (priority && ["low", "normal", "high", "urgent"].includes(priority)) {
      session.priority = priority;
    }

    session.history.push({
      action: "case_updated",
      performedBy: req.userId,
      performedAt: new Date(),
      details: "Case information updated",
    });

    await session.save();

    return res.status(200).json({
      success: true,
      message: "Counselling case updated successfully",
      data: session,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update counselling case",
      error: error.message,
    });
  }
};

// ==========================================
// 6. DASHBOARD STATISTICS FOR SESSIONS (CASES)
// GET /api/counselling-sessions/dashboard/stats
// ==========================================
exports.getDashboardStats = async (req, res) => {
  try {
    const query = { isDeleted: false };
    if (req.userRole === "counsellor") {
      query.counsellor = req.userId;
    }

    const [total, active, inProgress, onHold, completed, closed, cancelled] = await Promise.all([
      CounsellingSession.countDocuments(query),
      CounsellingSession.countDocuments({ ...query, status: "active" }),
      CounsellingSession.countDocuments({ ...query, status: "in_progress" }),
      CounsellingSession.countDocuments({ ...query, status: "on_hold" }),
      CounsellingSession.countDocuments({ ...query, status: "completed" }),
      CounsellingSession.countDocuments({ ...query, status: "closed" }),
      CounsellingSession.countDocuments({ ...query, status: "cancelled" }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Counselling case stats retrieved successfully",
      data: {
        total,
        active,
        inProgress,
        onHold,
        completed,
        closed,
        cancelled,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch session statistics",
      error: error.message,
    });
  }
};
