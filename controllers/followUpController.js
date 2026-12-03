// ==========================================
// FOLLOW-UP CONTROLLER
// Handles admissions follow-up task scheduling, status tracking,
// completion outcomes, reassignments, and automated overdue checks.
// Adheres strictly to MVC, CommonJS, and standard JSON responses.
// ==========================================

const FollowUp = require("../models/FollowUp");
const CounsellingRequest = require("../models/CounsellingRequest");
const CounsellingAssignment = require("../models/CounsellingAssignment");
const User = require("../models/User");

// Helper to check if caller is student
const isStudentUser = (req) => {
  const role = String(req.userRole || req.user?.role || "").toLowerCase();
  return role === "student" || role === "user";
};

// ----------------------------------------------------
// Helper: Automated Overdue Detection
// A task is marked overdue only when status is "pending" and dueAt has passed.
// Never overwrites "completed" or "cancelled" status.
// ----------------------------------------------------
const autoMarkOverdue = async () => {
  try {
    await FollowUp.updateMany(
      {
        status: "pending",
        dueAt: { $lt: new Date() },
        isDeleted: false,
      },
      {
        $set: { status: "overdue" },
      }
    );
  } catch (err) {
    console.error("Overdue detection error:", err.message);
  }
};

exports.autoMarkOverdue = autoMarkOverdue;

// ==========================================
// 1. CREATE FOLLOW-UP TASK
// POST /api/follow-ups
// ==========================================
exports.createFollowUp = async (req, res) => {
  try {
    // 1. Validate caller is not a student
    if (isStudentUser(req)) {
      return res.status(403).json({
        success: false,
        message: "Students are not permitted to create follow-up tasks",
      });
    }

    const {
      counsellingRequest: requestId,
      student: studentId,
      assignedTo: assignedToId,
      title,
      description,
      dueAt,
      type = "call",
      priority = "normal",
      visibility = "internal",
    } = req.body;

    // 2. Validate required fields
    if (!title || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Task title is required",
      });
    }

    if (!requestId) {
      return res.status(400).json({
        success: false,
        message: "Counselling request reference is required",
      });
    }

    if (!dueAt) {
      return res.status(400).json({
        success: false,
        message: "Due date and time is required",
      });
    }

    const parsedDueAt = new Date(dueAt);
    if (isNaN(parsedDueAt.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid due date format",
      });
    }

    // 3. Verify Counselling Request exists
    const counsellingReq = await CounsellingRequest.findById(requestId);
    if (!counsellingReq || counsellingReq.isDeleted) {
      return res.status(404).json({
        success: false,
        message: "Counselling request not found",
      });
    }

    // 4. Resolve Student ID
    const targetStudentId = studentId || counsellingReq.student;
    if (studentId && String(studentId) !== String(counsellingReq.student)) {
      return res.status(400).json({
        success: false,
        message: "Specified student does not match the counselling request student",
      });
    }

    const studentUser = await User.findById(targetStudentId);
    if (!studentUser) {
      return res.status(404).json({
        success: false,
        message: "Candidate student account not found",
      });
    }

    // 5. Resolve Assigned Counsellor
    let targetAssignedTo = assignedToId;
    if (!targetAssignedTo) {
      // Look up active assignment
      const activeAssignment = await CounsellingAssignment.findOne({
        counsellingRequest: requestId,
        status: "active",
      });
      targetAssignedTo = activeAssignment ? activeAssignment.counsellor : req.userId;
    }

    const assignedUser = await User.findById(targetAssignedTo);
    if (!assignedUser || assignedUser.status === "inactive") {
      return res.status(400).json({
        success: false,
        message: "Assigned officer/counsellor not found or account is inactive",
      });
    }

    // If counsellor is creating, ensure they are assigned to this request or assigning to self
    if (req.userRole === "counsellor") {
      const isAssigned = await CounsellingAssignment.findOne({
        counsellingRequest: requestId,
        counsellor: req.userId,
        status: "active",
      });
      if (!isAssigned && String(targetAssignedTo) !== String(req.userId)) {
        return res.status(403).json({
          success: false,
          message: "You can only create follow-ups for requests assigned to you",
        });
      }
    }

    // 6. Compute initial status
    const initialStatus = parsedDueAt < new Date() ? "overdue" : "pending";

    // 7. Create FollowUp record
    const newFollowUp = await FollowUp.create({
      counsellingRequest: requestId,
      student: targetStudentId,
      assignedTo: targetAssignedTo,
      createdBy: req.userId,
      title: title.trim(),
      description: description ? description.trim() : "",
      dueAt: parsedDueAt,
      type: ["call", "email", "document", "appointment", "other"].includes(type) ? type : "call",
      status: initialStatus,
      priority: ["low", "normal", "high", "urgent"].includes(priority) ? priority : "normal",
      visibility: visibility === "student_visible" ? "student_visible" : "internal",
      history: [
        {
          action: "created",
          performedBy: req.userId,
          performedAt: new Date(),
          details: `Task created and assigned to ${assignedUser.name || assignedUser.email}`,
        },
      ],
    });

    const populatedFollowUp = await FollowUp.findById(newFollowUp._id)
      .populate("student", "name email phone neetScore neetRollNumber category domicile")
      .populate("assignedTo", "name email phone role")
      .populate("createdBy", "name email role")
      .populate("counsellingRequest", "requestNumber status priority academicYear");

    return res.status(201).json({
      success: true,
      message: "Follow-up task created successfully",
      data: populatedFollowUp,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to create follow-up task",
      error: error.message,
    });
  }
};

// ==========================================
// 2. GET ALL FOLLOW-UP TASKS (WITH FILTERS & PAGINATION)
// GET /api/follow-ups
// ==========================================
exports.getAllFollowUps = async (req, res) => {
  try {
    // 1. Run overdue detection
    await autoMarkOverdue();

    // 2. Build base query with role authorization
    const query = { isDeleted: false };

    if (isStudentUser(req)) {
      // Students only see their own student-visible follow-ups
      query.student = req.userId;
      query.visibility = "student_visible";
    } else if (req.userRole === "counsellor") {
      // Counsellor sees tasks assigned to them or created by them
      query.$or = [{ assignedTo: req.userId }, { createdBy: req.userId }];
    }
    // SuperAdmin and Admin have unrestricted access

    // 3. Apply filters from query params
    const {
      status,
      type,
      priority,
      assignedTo,
      student,
      counsellingRequest,
      search,
      dateFrom,
      dateTo,
      dueToday,
      visibility,
      page = 1,
      limit = 10,
    } = req.query;

    if (status && status !== "all") {
      query.status = status;
    }

    if (type && type !== "all") {
      query.type = type;
    }

    if (priority && priority !== "all") {
      query.priority = priority;
    }

    if (assignedTo && assignedTo !== "all") {
      query.assignedTo = assignedTo;
    }

    if (student) {
      query.student = student;
    }

    if (counsellingRequest) {
      query.counsellingRequest = counsellingRequest;
    }

    if (visibility && visibility !== "all") {
      query.visibility = visibility;
    }

    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), "i");
      query.$or = [{ title: searchRegex }, { description: searchRegex }];
    }

    if (dueToday === "true" || dueToday === true) {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);
      query.dueAt = { $gte: startOfDay, $lte: endOfDay };
    } else if (dateFrom || dateTo) {
      query.dueAt = {};
      if (dateFrom) query.dueAt.$gte = new Date(dateFrom);
      if (dateTo) query.dueAt.$lte = new Date(dateTo);
    }

    // 4. Pagination & Sort
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const total = await FollowUp.countDocuments(query);
    const followUps = await FollowUp.find(query)
      .sort({ dueAt: 1 })
      .skip(skip)
      .limit(limitNum)
      .populate("student", "name email phone neetScore neetRollNumber category domicile")
      .populate("assignedTo", "name email phone role")
      .populate("createdBy", "name email role")
      .populate("counsellingRequest", "requestNumber status priority academicYear");

    // 5. Sanitize if caller is a student
    const sanitizedData =
      isStudentUser(req)
        ? followUps.map((f) => ({
            _id: f._id,
            title: f.title,
            dueAt: f.dueAt,
            type: f.type,
            status: f.status,
            priority: f.priority,
            description: f.description,
            completedAt: f.completedAt,
            counsellingRequest: f.counsellingRequest,
          }))
        : followUps;

    return res.status(200).json({
      success: true,
      message: "Follow-up tasks fetched successfully",
      data: sanitizedData,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch follow-up tasks",
      error: error.message,
    });
  }
};

// ==========================================
// 3. GET DASHBOARD STATISTICS
// GET /api/follow-ups/dashboard/stats
// ==========================================
exports.getDashboardStats = async (req, res) => {
  try {
    await autoMarkOverdue();

    const baseQuery = { isDeleted: false };
    if (req.userRole === "counsellor") {
      baseQuery.assignedTo = req.userId;
    }

    const total = await FollowUp.countDocuments(baseQuery);
    const pending = await FollowUp.countDocuments({ ...baseQuery, status: "pending" });
    const overdue = await FollowUp.countDocuments({ ...baseQuery, status: "overdue" });
    const completed = await FollowUp.countDocuments({ ...baseQuery, status: "completed" });
    const cancelled = await FollowUp.countDocuments({ ...baseQuery, status: "cancelled" });

    // Due Today: pending or overdue due today
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const dueToday = await FollowUp.countDocuments({
      ...baseQuery,
      status: { $in: ["pending", "overdue"] },
      dueAt: { $gte: startOfDay, $lte: endOfDay },
    });

    // Breakdown by type
    const [callCount, emailCount, docCount, apptCount, otherCount] = await Promise.all([
      FollowUp.countDocuments({ ...baseQuery, type: "call" }),
      FollowUp.countDocuments({ ...baseQuery, type: "email" }),
      FollowUp.countDocuments({ ...baseQuery, type: "document" }),
      FollowUp.countDocuments({ ...baseQuery, type: "appointment" }),
      FollowUp.countDocuments({ ...baseQuery, type: "other" }),
    ]);

    // Breakdown by priority
    const [urgentCount, highCount, normalCount, lowCount] = await Promise.all([
      FollowUp.countDocuments({ ...baseQuery, priority: "urgent" }),
      FollowUp.countDocuments({ ...baseQuery, priority: "high" }),
      FollowUp.countDocuments({ ...baseQuery, priority: "normal" }),
      FollowUp.countDocuments({ ...baseQuery, priority: "low" }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Follow-up dashboard statistics retrieved successfully",
      data: {
        total,
        pending,
        overdue,
        completed,
        cancelled,
        dueToday,
        byType: {
          call: callCount,
          email: emailCount,
          document: docCount,
          appointment: apptCount,
          other: otherCount,
        },
        byPriority: {
          urgent: urgentCount,
          high: highCount,
          normal: normalCount,
          low: lowCount,
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch follow-up statistics",
      error: error.message,
    });
  }
};

// ==========================================
// 4. GET TASKS ASSIGNED TO CURRENT COUNSELLOR
// GET /api/follow-ups/assigned-to-me
// ==========================================
exports.getAssignedToMe = async (req, res) => {
  try {
    await autoMarkOverdue();

    const { status, type, priority, page = 1, limit = 10 } = req.query;
    const query = { assignedTo: req.userId, isDeleted: false };

    if (status && status !== "all") query.status = status;
    if (type && type !== "all") query.type = type;
    if (priority && priority !== "all") query.priority = priority;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const total = await FollowUp.countDocuments(query);
    const tasks = await FollowUp.find(query)
      .sort({ dueAt: 1 })
      .skip(skip)
      .limit(limitNum)
      .populate("student", "name email phone neetScore neetRollNumber category domicile")
      .populate("assignedTo", "name email phone role")
      .populate("counsellingRequest", "requestNumber status priority academicYear");

    return res.status(200).json({
      success: true,
      message: "Assigned follow-up tasks retrieved successfully",
      data: tasks,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch assigned tasks",
      error: error.message,
    });
  }
};

// ==========================================
// 5. GET TASKS FOR A SPECIFIC STUDENT
// GET /api/follow-ups/student/:studentId
// ==========================================
exports.getStudentFollowUps = async (req, res) => {
  try {
    await autoMarkOverdue();
    const { studentId } = req.params;

    // Student privacy enforcement
    if (isStudentUser(req) && String(req.userId) !== String(studentId)) {
      return res.status(403).json({
        success: false,
        message: "You can only view follow-up tasks scheduled for yourself",
      });
    }

    const query = { student: studentId, isDeleted: false };
    if (isStudentUser(req)) {
      query.visibility = "student_visible";
    }

    const tasks = await FollowUp.find(query)
      .sort({ dueAt: 1 })
      .populate("counsellingRequest", "requestNumber status priority academicYear")
      .populate("assignedTo", "name email role");

    // Sanitize for student: hide internal descriptions or private history
    const sanitized =
      isStudentUser(req)
        ? tasks.map((t) => ({
            _id: t._id,
            title: t.title,
            dueAt: t.dueAt,
            type: t.type,
            status: t.status,
            priority: t.priority,
            description: t.description,
            completedAt: t.completedAt,
            assignedTo: {
              name: t.assignedTo?.name || "Admissions Officer",
              role: t.assignedTo?.role || "counsellor",
            },
            counsellingRequest: t.counsellingRequest,
          }))
        : tasks;

    return res.status(200).json({
      success: true,
      message: "Student follow-ups retrieved successfully",
      data: sanitized,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch student follow-up tasks",
      error: error.message,
    });
  }
};

// ==========================================
// 6. GET SINGLE FOLLOW-UP TASK BY ID
// GET /api/follow-ups/:id
// ==========================================
exports.getFollowUpById = async (req, res) => {
  try {
    await autoMarkOverdue();
    const { id } = req.params;

    const task = await FollowUp.findOne({ _id: id, isDeleted: false })
      .populate("student", "name email phone neetScore neetRollNumber category domicile")
      .populate("assignedTo", "name email phone role")
      .populate("createdBy", "name email role")
      .populate("cancelledBy", "name email role")
      .populate("history.performedBy", "name email role")
      .populate("counsellingRequest", "requestNumber status priority academicYear");

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Follow-up task not found",
      });
    }

    // Role privacy checks
    if (isStudentUser(req)) {
      if (String(task.student._id) !== String(req.userId) || task.visibility !== "student_visible") {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to view this follow-up task",
        });
      }
      return res.status(200).json({
        success: true,
        data: {
          _id: task._id,
          title: task.title,
          dueAt: task.dueAt,
          type: task.type,
          status: task.status,
          priority: task.priority,
          description: task.description,
          completedAt: task.completedAt,
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: "Follow-up task retrieved successfully",
      data: task,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve follow-up task",
      error: error.message,
    });
  }
};

// ==========================================
// 7. EDIT / UPDATE FOLLOW-UP TASK
// PATCH /api/follow-ups/:id
// ==========================================
exports.updateFollowUp = async (req, res) => {
  try {
    if (isStudentUser(req)) {
      return res.status(403).json({
        success: false,
        message: "Students are not permitted to edit follow-up tasks",
      });
    }

    const { id } = req.params;
    const task = await FollowUp.findOne({ _id: id, isDeleted: false });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Follow-up task not found",
      });
    }

    const { title, description, dueAt, type, priority, visibility, assignedTo } = req.body;

    // Check reassignment
    if (assignedTo && String(assignedTo) !== String(task.assignedTo)) {
      const newAssignee = await User.findById(assignedTo);
      if (!newAssignee) {
        return res.status(400).json({
          success: false,
          message: "New assignee user account not found",
        });
      }
      task.history.push({
        action: "reassigned",
        performedBy: req.userId,
        performedAt: new Date(),
        details: `Task reassigned to ${newAssignee.name || newAssignee.email}`,
      });
      task.assignedTo = assignedTo;
    }

    if (title && title.trim()) task.title = title.trim();
    if (description !== undefined) task.description = description.trim();
    if (type && ["call", "email", "document", "appointment", "other"].includes(type)) task.type = type;
    if (priority && ["low", "normal", "high", "urgent"].includes(priority)) task.priority = priority;
    if (visibility && ["internal", "student_visible"].includes(visibility)) task.visibility = visibility;

    if (dueAt) {
      const nextDue = new Date(dueAt);
      if (!isNaN(nextDue.getTime())) {
        task.dueAt = nextDue;
        if (task.status === "overdue" && nextDue > new Date()) {
          task.status = "pending";
        } else if (task.status === "pending" && nextDue < new Date()) {
          task.status = "overdue";
        }
      }
    }

    task.history.push({
      action: "updated",
      performedBy: req.userId,
      performedAt: new Date(),
      details: "Task details updated",
    });

    await task.save();

    const updatedTask = await FollowUp.findById(id)
      .populate("student", "name email phone neetScore neetRollNumber category domicile")
      .populate("assignedTo", "name email phone role")
      .populate("createdBy", "name email role")
      .populate("counsellingRequest", "requestNumber status priority academicYear");

    return res.status(200).json({
      success: true,
      message: "Follow-up task updated successfully",
      data: updatedTask,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update follow-up task",
      error: error.message,
    });
  }
};

// ==========================================
// 8. COMPLETE FOLLOW-UP TASK
// PATCH /api/follow-ups/:id/complete
// ==========================================
exports.completeFollowUp = async (req, res) => {
  try {
    if (isStudentUser(req)) {
      return res.status(403).json({
        success: false,
        message: "Students are not permitted to complete follow-up tasks",
      });
    }

    const { id } = req.params;
    const { outcome } = req.body;

    const task = await FollowUp.findOne({ _id: id, isDeleted: false });
    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Follow-up task not found",
      });
    }

    if (task.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Cancelled tasks cannot be marked as completed directly",
      });
    }

    task.status = "completed";
    task.completedAt = new Date();
    task.outcome = outcome ? outcome.trim() : "Completed as scheduled";

    task.history.push({
      action: "completed",
      performedBy: req.userId,
      performedAt: new Date(),
      details: task.outcome,
    });

    await task.save();

    const completed = await FollowUp.findById(id)
      .populate("student", "name email phone")
      .populate("assignedTo", "name email role")
      .populate("counsellingRequest", "requestNumber status");

    return res.status(200).json({
      success: true,
      message: "Follow-up task marked as completed",
      data: completed,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to complete follow-up task",
      error: error.message,
    });
  }
};

// ==========================================
// 9. CANCEL FOLLOW-UP TASK
// PATCH /api/follow-ups/:id/cancel
// ==========================================
exports.cancelFollowUp = async (req, res) => {
  try {
    if (isStudentUser(req)) {
      return res.status(403).json({
        success: false,
        message: "Students are not permitted to cancel follow-up tasks",
      });
    }

    const { id } = req.params;
    const { cancellationReason } = req.body;

    if (!cancellationReason || !cancellationReason.trim()) {
      return res.status(400).json({
        success: false,
        message: "Cancellation reason is required",
      });
    }

    const task = await FollowUp.findOne({ _id: id, isDeleted: false });
    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Follow-up task not found",
      });
    }

    task.status = "cancelled";
    task.cancelledAt = new Date();
    task.cancelledBy = req.userId;
    task.cancellationReason = cancellationReason.trim();

    task.history.push({
      action: "cancelled",
      performedBy: req.userId,
      performedAt: new Date(),
      details: cancellationReason.trim(),
    });

    await task.save();

    const cancelled = await FollowUp.findById(id)
      .populate("student", "name email phone")
      .populate("assignedTo", "name email role");

    return res.status(200).json({
      success: true,
      message: "Follow-up task cancelled successfully",
      data: cancelled,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to cancel follow-up task",
      error: error.message,
    });
  }
};

// ==========================================
// 10. RESCHEDULE FOLLOW-UP TASK
// PATCH /api/follow-ups/:id/reschedule
// ==========================================
exports.rescheduleFollowUp = async (req, res) => {
  try {
    if (isStudentUser(req)) {
      return res.status(403).json({
        success: false,
        message: "Students are not permitted to reschedule follow-up tasks",
      });
    }

    const { id } = req.params;
    const { dueAt, rescheduledReason } = req.body;

    if (!dueAt) {
      return res.status(400).json({
        success: false,
        message: "New due date is required for rescheduling",
      });
    }

    const newDueAt = new Date(dueAt);
    if (isNaN(newDueAt.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid due date format",
      });
    }

    const task = await FollowUp.findOne({ _id: id, isDeleted: false });
    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Follow-up task not found",
      });
    }

    const previousDue = task.dueAt;
    task.dueAt = newDueAt;
    task.rescheduledAt = new Date();
    task.rescheduledReason = rescheduledReason ? rescheduledReason.trim() : "";

    // Reset status to pending if future date
    if (task.status === "overdue" && newDueAt > new Date()) {
      task.status = "pending";
    }

    task.history.push({
      action: "rescheduled",
      performedBy: req.userId,
      performedAt: new Date(),
      details: `Rescheduled from ${previousDue ? previousDue.toLocaleString("en-IN") : "—"} to ${newDueAt.toLocaleString("en-IN")}. ${task.rescheduledReason ? "Reason: " + task.rescheduledReason : ""}`,
    });

    await task.save();

    const rescheduled = await FollowUp.findById(id)
      .populate("student", "name email phone")
      .populate("assignedTo", "name email role");

    return res.status(200).json({
      success: true,
      message: "Follow-up task rescheduled successfully",
      data: rescheduled,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to reschedule follow-up task",
      error: error.message,
    });
  }
};

// ==========================================
// 11. AUTOMATED OVERDUE DETECTION & REMINDER PROCESSOR
// Automatically transitions expired pending tasks to overdue,
// delivers notifications, and preserves reminder delivery history without duplicates.
// ==========================================
const processAutomatedReminders = async () => {
  try {
    // 1. Mark overdue tasks
    await autoMarkOverdue();

    const now = new Date();
    const next24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    // 2. Upcoming tasks (due within next 24 hours, pending, no upcoming_due reminder sent)
    const upcomingTasks = await FollowUp.find({
      status: "pending",
      dueAt: { $gte: now, $lte: next24Hours },
      isDeleted: false,
      "remindersSent.type": { $ne: "upcoming_due" },
    }).populate("assignedTo", "name email").populate("student", "name email");

    for (const task of upcomingTasks) {
      task.remindersSent.push({
        type: "upcoming_due",
        sentAt: new Date(),
        notes: `Automated reminder: Task "${task.title}" is due on ${new Date(task.dueAt).toLocaleString("en-IN")}`,
      });
      await task.save();
    }

    // 3. Overdue tasks (status is overdue, no overdue alert sent)
    const overdueTasks = await FollowUp.find({
      status: "overdue",
      isDeleted: false,
      "remindersSent.type": { $ne: "overdue" },
    }).populate("assignedTo", "name email").populate("student", "name email");

    for (const task of overdueTasks) {
      task.remindersSent.push({
        type: "overdue",
        sentAt: new Date(),
        notes: `Automated alert: Task "${task.title}" was due on ${new Date(task.dueAt).toLocaleString("en-IN")} and is now overdue`,
      });
      await task.save();
    }

    return {
      success: true,
      upcomingRemindersProcessed: upcomingTasks.length,
      overdueRemindersProcessed: overdueTasks.length,
    };
  } catch (err) {
    console.error("Automated reminders error:", err.message);
    return { success: false, error: err.message };
  }
};

exports.processAutomatedReminders = processAutomatedReminders;

// Manual trigger endpoint for administrators
exports.triggerRemindersManually = async (req, res) => {
  try {
    const result = await processAutomatedReminders();
    return res.status(200).json({
      success: true,
      message: "Automated follow-up reminders processed successfully",
      data: result,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to process reminders",
      error: error.message,
    });
  }
};


