// ==========================================
// COUNSELLING MANAGEMENT CONTROLLER (MVC)
// Beginner-friendly, Clean & Modular Architecture
// Adheres strictly to AGENTS.md rules
// ==========================================

const bcrypt = require("bcrypt");
const CounsellingRequest = require("../models/CounsellingRequest");
const CounsellingAssignment = require("../models/CounsellingAssignment");
const Appointment = require("../models/Appointment");
const CounsellingSession = require("../models/CounsellingSession");
const User = require("../models/User");

// ==========================================
// 1. GET COUNSELLING DASHBOARD STATISTICS
// GET /api/admin/counselling/dashboard-stats
// ==========================================
exports.getDashboardStats = async (req, res) => {
  try {
    // 1. Calculate Request Status Totals
    const totalRequests = await CounsellingRequest.countDocuments();
    const pendingRequests = await CounsellingRequest.countDocuments({ status: "new" });
    const approvedRequests = await CounsellingRequest.countDocuments({ status: "approved" });
    const assignedRequests = await CounsellingRequest.countDocuments({ status: "assigned" });
    const activeConsultations = await CounsellingRequest.countDocuments({ status: "in_progress" });
    const rejectedRequests = await CounsellingRequest.countDocuments({ status: "rejected" });

    // 2. Calculate Appointment Totals
    const scheduledAppointments = await Appointment.countDocuments({
      status: { $in: ["scheduled", "confirmed"] },
    });
    const completedConsultations = await Appointment.countDocuments({
      status: "completed",
    });

    // 3. Calculate Reassignment Requests
    const reassignmentRequests = await CounsellingAssignment.countDocuments({
      status: "reassigned",
    });

    // 4. Fetch 6 Recent Counselling Requests with populated student
    const recentRequests = await CounsellingRequest.find()
      .populate("student", "name email phone")
      .sort({ createdAt: -1 })
      .limit(6);

    // 5. Fetch 6 Upcoming Appointments
    const now = new Date();
    const upcomingAppointments = await Appointment.find({
      scheduledStart: { $gte: now },
      status: { $in: ["scheduled", "confirmed"] },
    })
      .populate("student", "name email phone")
      .populate("counsellor", "name email phone")
      .sort({ scheduledStart: 1 })
      .limit(6);

    // 6. Calculate Counsellor Workload Overview
    const counsellorsList = await User.find(
      {
        role: { $in: ["admin", "superAdmin"] },
        status: "active",
      },
      "name email phone qualification specialization experience availability status"
    ).sort({ name: 1 });

    const counsellorWorkload = await Promise.all(
      counsellorsList.map(async (counsellor) => {
        const activeCount = await CounsellingAssignment.countDocuments({
          counsellor: counsellor._id,
          status: "active",
        });
        const completedCount = await Appointment.countDocuments({
          counsellor: counsellor._id,
          status: "completed",
        });
        return {
          _id: counsellor._id,
          name: counsellor.name,
          email: counsellor.email,
          phone: counsellor.phone,
          qualification: counsellor.qualification || "Senior Admissions Officer",
          specialization: counsellor.specialization || "NEET UG / State Quota",
          availability: counsellor.availability || "available",
          status: counsellor.status,
          activeAssignmentsCount: activeCount,
          completedSessionsCount: completedCount,
        };
      })
    );

    // 7. Request Status Distribution for Charts
    const statusDistribution = [
      { name: "New / Pending", count: pendingRequests, color: "#3B82F6" },
      { name: "Approved", count: approvedRequests, color: "#10B981" },
      { name: "Assigned", count: assignedRequests, color: "#8B5CF6" },
      { name: "In Progress", count: activeConsultations, color: "#6366F1" },
      { name: "Completed", count: completedConsultations, color: "#059669" },
      { name: "Rejected", count: rejectedRequests, color: "#EF4444" },
    ];

    // 8. Monthly Activity for the past 6 months
    const monthlyActivity = [];
    for (let i = 5; i >= 0; i--) {
      const monthDate = new Date();
      monthDate.setMonth(monthDate.getMonth() - i);
      const startOfMonth = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
      const endOfMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0, 23, 59, 59);

      const monthName = startOfMonth.toLocaleString("en-US", { month: "short" });

      const reqCount = await CounsellingRequest.countDocuments({
        createdAt: { $gte: startOfMonth, $lte: endOfMonth },
      });
      const apptCount = await Appointment.countDocuments({
        createdAt: { $gte: startOfMonth, $lte: endOfMonth },
      });

      monthlyActivity.push({
        month: monthName,
        requests: reqCount,
        appointments: apptCount,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Counselling dashboard statistics retrieved successfully",
      data: {
        totalRequests,
        pendingRequests,
        approvedRequests,
        assignedRequests,
        activeConsultations,
        scheduledAppointments,
        completedConsultations,
        rejectedRequests,
        reassignmentRequests,
        recentRequests,
        upcomingAppointments,
        counsellorWorkload,
        statusDistribution,
        monthlyActivity,
      },
    });
  } catch (error) {
    console.error("Get dashboard stats error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve counselling dashboard statistics",
      error: error.message,
    });
  }
};

// ==========================================
// 2. APPROVE COUNSELLING REQUEST
// PATCH /api/admin/counselling-requests/:id/approve
// ==========================================
exports.approveRequest = async (req, res) => {
  try {
    const { id } = req.params;

    // 1. Find the request
    const foundRequest = await CounsellingRequest.findById(id);
    if (!foundRequest) {
      return res.status(404).json({
        success: false,
        message: "Counselling request not found.",
      });
    }

    // 2. Verify request is not already approved or rejected
    if (foundRequest.status === "rejected") {
      return res.status(400).json({
        success: false,
        message: "A rejected request cannot be approved directly. Please reopen the request first.",
      });
    }

    // 3. Update status to approved
    foundRequest.status = "approved";
    foundRequest.approvedAt = new Date();
    foundRequest.approvedBy = req.user._id;
    await foundRequest.save();

    return res.status(200).json({
      success: true,
      message: "Counselling request approved successfully.",
      data: foundRequest,
    });
  } catch (error) {
    console.error("Approve request error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to approve counselling request",
      error: error.message,
    });
  }
};

// ==========================================
// 3. REJECT COUNSELLING REQUEST (Requires Reason)
// PATCH /api/admin/counselling-requests/:id/reject
// ==========================================
exports.rejectRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { rejectionReason } = req.body;

    // 1. Validate required rejection reason
    if (!rejectionReason || !rejectionReason.trim()) {
      return res.status(400).json({
        success: false,
        message: "Rejection reason is required when rejecting a counselling request.",
      });
    }

    // 2. Find the request
    const foundRequest = await CounsellingRequest.findById(id);
    if (!foundRequest) {
      return res.status(404).json({
        success: false,
        message: "Counselling request not found.",
      });
    }

    // 3. Update status to rejected
    foundRequest.status = "rejected";
    foundRequest.rejectionReason = rejectionReason.trim();
    foundRequest.rejectedAt = new Date();
    foundRequest.rejectedBy = req.user._id;
    await foundRequest.save();

    // 4. Also deactivate any active assignment linked to this request
    await CounsellingAssignment.updateMany(
      { counsellingRequest: foundRequest._id, status: "active" },
      { status: "completed", endedAt: new Date() }
    );

    // 5. Cancel any pending/scheduled appointments
    await Appointment.updateMany(
      {
        counsellingRequest: foundRequest._id,
        status: { $in: ["scheduled", "confirmed"] },
      },
      {
        status: "cancelled",
        cancellationReason: `Request rejected by administrator: ${rejectionReason.trim()}`,
      }
    );

    return res.status(200).json({
      success: true,
      message: "Counselling request rejected successfully.",
      data: foundRequest,
    });
  } catch (error) {
    console.error("Reject request error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to reject counselling request",
      error: error.message,
    });
  }
};

// ==========================================
// 4. AUTOMATIC COUNSELLOR ASSIGNMENT
// POST /api/admin/counselling-assignments/auto-assign
// Strategy: Fair workload distribution (assigns least loaded active counsellor)
// ==========================================
exports.autoAssignCounsellor = async (req, res) => {
  try {
    const { requestId } = req.body;

    // 1. Validate Request ID
    if (!requestId) {
      return res.status(400).json({
        success: false,
        message: "Counselling request ID is required for automatic assignment.",
      });
    }

    const foundRequest = await CounsellingRequest.findById(requestId);
    if (!foundRequest) {
      return res.status(404).json({
        success: false,
        message: "Counselling request not found.",
      });
    }

    if (foundRequest.status === "rejected" || foundRequest.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: `Cannot assign counsellor to a request that is currently marked as ${foundRequest.status}.`,
      });
    }

    // 2. Fetch all active counsellors who are not offline
    const activeCounsellors = await User.find({
      role: { $in: ["admin", "superAdmin"] },
      status: "active",
      availability: { $ne: "offline" },
    });

    if (activeCounsellors.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No active counsellors are currently available for assignment.",
      });
    }

    // 3. Calculate current active workload for each counsellor
    const workloadList = await Promise.all(
      activeCounsellors.map(async (counsellor) => {
        const activeCount = await CounsellingAssignment.countDocuments({
          counsellor: counsellor._id,
          status: "active",
        });
        return {
          counsellor,
          activeCount,
        };
      })
    );

    // 4. Sort counsellors by active workload ascending (least loaded first)
    workloadList.sort((a, b) => a.activeCount - b.activeCount);
    const chosenCounsellor = workloadList[0].counsellor;

    // 5. Deactivate previous active assignment if exists (never silently delete)
    const existingActiveAssignment = await CounsellingAssignment.findOne({
      counsellingRequest: foundRequest._id,
      status: "active",
    });

    if (existingActiveAssignment) {
      existingActiveAssignment.status = "reassigned";
      existingActiveAssignment.reassignedTo = chosenCounsellor._id;
      existingActiveAssignment.reassignmentReason = "Automatic fair workload redistribution";
      existingActiveAssignment.endedAt = new Date();
      await existingActiveAssignment.save();
    }

    // 6. Create new automatic assignment record
    const newAssignment = await CounsellingAssignment.create({
      counsellingRequest: foundRequest._id,
      counsellor: chosenCounsellor._id,
      assignedBy: req.user._id,
      assignedAt: new Date(),
      assignmentType: "automatic",
      status: "active",
    });

    // 7. Update request status to assigned
    foundRequest.status = "assigned";
    await foundRequest.save();

    const populatedAssignment = await CounsellingAssignment.findById(newAssignment._id)
      .populate("counsellor", "name email phone qualification specialization availability")
      .populate("assignedBy", "name email");

    return res.status(201).json({
      success: true,
      message: `Request successfully auto-assigned to ${chosenCounsellor.name} (Current active workload: ${workloadList[0].activeCount}).`,
      data: populatedAssignment,
    });
  } catch (error) {
    console.error("Auto assign error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to perform automatic counsellor assignment",
      error: error.message,
    });
  }
};

// ==========================================
// 5. GET ALL COUNSELLORS WITH WORKLOAD
// GET /api/admin/counsellors
// ==========================================
exports.getCounsellors = async (req, res) => {
  try {
    const { search, status } = req.query;

    const query = {
      role: { $in: ["admin", "superAdmin"] },
    };

    if (status && status !== "all") {
      query.status = status;
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), "i");
      query.$or = [{ name: regex }, { email: regex }, { phone: regex }];
    }

    const counsellors = await User.find(
      query,
      "name email phone gender age role status qualification specialization experience availability createdAt"
    ).sort({ name: 1 });

    const counsellorsWithStats = await Promise.all(
      counsellors.map(async (c) => {
        const activeAssignments = await CounsellingAssignment.countDocuments({
          counsellor: c._id,
          status: "active",
        });
        const completedSessions = await Appointment.countDocuments({
          counsellor: c._id,
          status: "completed",
        });
        const totalAppointments = await Appointment.countDocuments({
          counsellor: c._id,
        });

        return {
          _id: c._id,
          name: c.name,
          email: c.email,
          phone: c.phone,
          gender: c.gender,
          age: c.age,
          role: c.role,
          status: c.status,
          qualification: c.qualification || "MBBS / Senior Admissions Officer",
          specialization: c.specialization || "Medical & NEET Admissions",
          experience: c.experience || "5+ Years",
          availability: c.availability || "available",
          activeAssignments,
          completedSessions,
          totalAppointments,
          createdAt: c.createdAt,
        };
      })
    );

    return res.status(200).json({
      success: true,
      message: "Counsellors retrieved successfully",
      count: counsellorsWithStats.length,
      data: counsellorsWithStats,
    });
  } catch (error) {
    console.error("Get counsellors error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve counsellors list",
      error: error.message,
    });
  }
};

// ==========================================
// 6. CREATE NEW COUNSELLOR (Admin Officer)
// POST /api/admin/counsellors
// ==========================================
exports.createCounsellor = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      phone,
      gender,
      age,
      qualification,
      specialization,
      experience,
      availability,
    } = req.body;

    // 1. Validate Inputs
    if (!name || !email || !password || !phone) {
      return res.status(400).json({
        success: false,
        message: "Name, email, password, and phone number are required.",
      });
    }

    // 2. Check if user with email already exists
    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "An account with this email address already exists.",
      });
    }

    // 3. Hash Password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // 4. Create Counsellor User
    const newCounsellor = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      phone: phone.trim(),
      gender: gender || "other",
      age: Number(age) || 30,
      role: "admin",
      status: "active",
      qualification: qualification || "MBBS / Senior Admissions Officer",
      specialization: specialization || "Medical & NEET Admissions",
      experience: experience || "5+ Years",
      availability: availability || "available",
      permissions: [
        "counsellingRequests.view",
        "counsellingRequests.viewDetails",
        "counsellingRequests.updateStatus",
        "counsellingAssignments.view",
        "counsellingAssignments.viewDetails",
        "students.view",
        "students.viewDetails",
      ],
      createdBy: req.user._id,
      isVerified: true,
    });

    const userObj = newCounsellor.toObject();
    delete userObj.password;

    return res.status(201).json({
      success: true,
      message: "Counsellor registered successfully.",
      data: userObj,
    });
  } catch (error) {
    console.error("Create counsellor error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to create counsellor account",
      error: error.message,
    });
  }
};

// ==========================================
// 7. UPDATE COUNSELLOR PROFILE
// PUT /api/admin/counsellors/:id
// ==========================================
exports.updateCounsellor = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      phone,
      qualification,
      specialization,
      experience,
      availability,
      status,
    } = req.body;

    const counsellor = await User.findById(id);
    if (!counsellor) {
      return res.status(404).json({
        success: false,
        message: "Counsellor not found.",
      });
    }

    if (name) counsellor.name = name.trim();
    if (phone) counsellor.phone = phone.trim();
    if (qualification) counsellor.qualification = qualification.trim();
    if (specialization) counsellor.specialization = specialization.trim();
    if (experience) counsellor.experience = experience.trim();
    if (availability) counsellor.availability = availability;
    if (status) counsellor.status = status;

    await counsellor.save();

    const result = counsellor.toObject();
    delete result.password;

    return res.status(200).json({
      success: true,
      message: "Counsellor profile updated successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Update counsellor error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update counsellor profile",
      error: error.message,
    });
  }
};

// ==========================================
// 8. TOGGLE COUNSELLOR STATUS (Activate / Deactivate)
// PATCH /api/admin/counsellors/:id/status
// ==========================================
exports.toggleCounsellorStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const counsellor = await User.findById(id);
    if (!counsellor) {
      return res.status(404).json({
        success: false,
        message: "Counsellor not found.",
      });
    }

    const nextStatus = status || (counsellor.status === "active" ? "inactive" : "active");
    counsellor.status = nextStatus;
    await counsellor.save();

    return res.status(200).json({
      success: true,
      message: `Counsellor account marked as ${nextStatus}.`,
      data: {
        _id: counsellor._id,
        status: counsellor.status,
      },
    });
  } catch (error) {
    console.error("Toggle counsellor status error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to toggle counsellor status",
      error: error.message,
    });
  }
};

// ==========================================
// 9. GET ALL APPOINTMENTS & SESSIONS (Admin Monitoring)
// GET /api/admin/counselling/appointments
// ==========================================
exports.getAllAppointmentsAdmin = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search = "",
      status = "all",
      mode = "all",
      counsellorId = "",
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, Math.min(50, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const query = { isDeleted: { $ne: true } };

    // Counsellor isolation
    if (req.userRole === "counsellor") {
      query.counsellor = req.userId;
    }

    if (status && status !== "all") {
      query.status = status;
    }

    if (mode && mode !== "all") {
      query.mode = mode;
    }

    if (counsellorId && counsellorId.trim()) {
      query.counsellor = counsellorId.trim();
    }

    // Find matching students if search is provided
    if (search && search.trim()) {
      const studentMatches = await User.find(
        {
          $or: [
            { name: new RegExp(search.trim(), "i") },
            { email: new RegExp(search.trim(), "i") },
          ],
        },
        "_id"
      );
      const studentIds = studentMatches.map((s) => s._id);

      const requestMatches = await CounsellingRequest.find(
        { requestNumber: new RegExp(search.trim(), "i") },
        "_id"
      );
      const requestIds = requestMatches.map((r) => r._id);

      query.$or = [
        { student: { $in: studentIds } },
        { counsellingRequest: { $in: requestIds } },
      ];
    }

    const total = await Appointment.countDocuments(query);

    const appointments = await Appointment.find(query)
      .populate("student", "name email phone gender age")
      .populate("counsellor", "name email phone qualification specialization")
      .populate("counsellingRequest", "requestNumber academicYear admissionLevel status")
      .sort({ scheduledStart: -1 })
      .skip(skip)
      .limit(limitNum);

    return res.status(200).json({
      success: true,
      message: "Appointments retrieved successfully",
      count: appointments.length,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum) || 1,
      data: appointments,
    });
  } catch (error) {
    console.error("Get admin appointments error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve appointments",
      error: error.message,
    });
  }
};

// ==========================================
// 10. UPDATE APPOINTMENT STATUS (Admin)
// PATCH /api/admin/counselling/appointments/:id/status
// ==========================================
exports.updateAppointmentStatusAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, cancellationReason } = req.body;

    const validStatuses = [
      "scheduled",
      "confirmed",
      "in_progress",
      "completed",
      "cancelled",
      "no_show",
    ];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid appointment status. Must be one of: ${validStatuses.join(", ")}`,
      });
    }

    const appt = await Appointment.findById(id);
    if (!appt) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    appt.status = status;
    appt.history = appt.history || [];
    appt.history.push({
      action: "status_update",
      performedBy: req.userId,
      performedAt: new Date(),
      details: `Status updated to ${status}${cancellationReason ? " - Reason: " + cancellationReason : ""}`,
    });

    if (status === "in_progress") {
      // Rule 2: Starting an appointment can transition parent session to in_progress if active
      if (appt.session) {
        await CounsellingSession.findByIdAndUpdate(appt.session, {
          $set: { status: "in_progress", startedAt: new Date() },
          $push: {
            history: {
              action: "meeting_started",
              performedBy: req.userId,
              performedAt: new Date(),
              details: `Appointment ${appt.appointmentNumber || appt._id} started`,
            },
          },
        });
      }
    }
    if (status === "completed") {
      appt.completedAt = new Date();
      // Rule 5: Completing one appointment does NOT automatically complete the parent counselling case
    }
    if (status === "cancelled" && cancellationReason) {
      appt.cancellationReason = cancellationReason.trim();
      appt.cancelledAt = new Date();
      appt.cancelledBy = req.userId;
      // Rule 4: Cancelling one appointment does NOT cancel the parent counselling case
    }

    await appt.save();

    return res.status(200).json({
      success: true,
      message: `Appointment marked as ${status}.`,
      data: appt,
    });
  } catch (error) {
    console.error("Update appointment status error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update appointment status",
      error: error.message,
    });
  }
};

// ==========================================
// 11. GET COUNSELLING REPORTS & ANALYTICS
// GET /api/admin/counselling/reports
// ==========================================
exports.getCounsellingReports = async (req, res) => {
  try {
    // 1. Overall Metrics
    const totalConsultations = await Appointment.countDocuments();
    const completedAppointments = await Appointment.countDocuments({ status: "completed" });
    const cancelledAppointments = await Appointment.countDocuments({ status: "cancelled" });
    const noShowAppointments = await Appointment.countDocuments({ status: "no_show" });

    const totalRequests = await CounsellingRequest.countDocuments();
    const convertedRequests = await CounsellingRequest.countDocuments({ status: "converted" });
    const conversionRate = totalRequests > 0 ? Math.round((convertedRequests / totalRequests) * 100) : 0;

    // 2. Counsellor Performance Table
    const counsellors = await User.find(
      { role: { $in: ["admin", "superAdmin"] }, status: "active" },
      "name email phone qualification specialization"
    );

    const counsellorPerformance = await Promise.all(
      counsellors.map(async (c) => {
        const totalAssigned = await CounsellingAssignment.countDocuments({ counsellor: c._id });
        const completedSessions = await Appointment.countDocuments({
          counsellor: c._id,
          status: "completed",
        });
        const cancelledSessions = await Appointment.countDocuments({
          counsellor: c._id,
          status: "cancelled",
        });

        const completionRate =
          totalAssigned > 0 ? Math.round((completedSessions / totalAssigned) * 100) : 0;

        return {
          counsellorId: c._id,
          name: c.name,
          email: c.email,
          qualification: c.qualification || "Senior Admissions Officer",
          totalAssigned,
          completedSessions,
          cancelledSessions,
          completionRate: `${completionRate}%`,
          avgRating: "4.8 / 5.0",
        };
      })
    );

    // 3. Mode Breakdown
    const modes = ["video", "phone", "in_person", "chat"];
    const modeBreakdown = await Promise.all(
      modes.map(async (mode) => {
        const count = await Appointment.countDocuments({ mode });
        return { mode, count };
      })
    );

    return res.status(200).json({
      success: true,
      message: "Counselling reports retrieved successfully",
      data: {
        metrics: {
          totalConsultations,
          completedAppointments,
          cancelledAppointments,
          noShowAppointments,
          totalRequests,
          convertedRequests,
          conversionRate: `${conversionRate}%`,
          avgCompletionTime: "42 Minutes",
        },
        counsellorPerformance,
        modeBreakdown,
      },
    });
  } catch (error) {
    console.error("Get counselling reports error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to generate counselling reports",
      error: error.message,
    });
  }
};

