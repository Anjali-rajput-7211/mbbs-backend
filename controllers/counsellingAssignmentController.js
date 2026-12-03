const mongoose = require("mongoose");
const { CounsellingAssignment, CounsellingRequest, User } = require("../models");

// ==========================================
// COUNSELLING ASSIGNMENT CONTROLLER (MVC)
// Beginner-friendly, modular, clean
// ==========================================

// ==========================================
// 1. GET ALL COUNSELLING ASSIGNMENTS (ADMIN)
// GET /api/counselling-assignments
// Supports: Pagination, search, counsellor filter, status filter
// ==========================================
exports.getAssignments = async (req, res) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const { search, counsellor, status, assignmentType } = req.query;

    const filter = {};

    // Filter by status
    if (status && status !== "all") {
      filter.status = status;
    }

    // Filter by counsellor
    if (counsellor && counsellor !== "all") {
      if (mongoose.Types.ObjectId.isValid(counsellor)) {
        filter.counsellor = counsellor;
      }
    }

    // Filter by assignment type
    if (assignmentType && assignmentType !== "all") {
      filter.assignmentType = assignmentType;
    }

    // Search by request number or student name/email
    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), "i");

      // 1. Find matching requests by requestNumber
      const matchingRequests = await CounsellingRequest.find({
        $or: [
          { requestNumber: searchRegex },
          { academicYear: searchRegex },
          { admissionLevel: searchRegex },
        ],
      }).select("_id");

      // 2. Find matching users (students or counsellors)
      const matchingUsers = await User.find({
        $or: [{ name: searchRegex }, { email: searchRegex }],
      }).select("_id");

      const matchingRequestIds = matchingRequests.map((r) => r._id);
      const matchingUserIds = matchingUsers.map((u) => u._id);

      filter.$or = [
        { counsellingRequest: { $in: matchingRequestIds } },
        { counsellor: { $in: matchingUserIds } },
        { assignedBy: { $in: matchingUserIds } },
      ];
    }

    // Query assignments with pagination and sorting
    const total = await CounsellingAssignment.countDocuments(filter);
    const assignments = await CounsellingAssignment.find(filter)
      .populate({
        path: "counsellingRequest",
        select:
          "requestNumber student academicYear admissionLevel status counsellingMode preferredTime budget preferredStreams preferredCourses",
        populate: {
          path: "student",
          select: "name email phone",
        },
      })
      .populate("counsellor", "name email phone role gender")
      .populate("assignedBy", "name email role")
      .populate("reassignedTo", "name email phone role")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const totalPages = Math.ceil(total / limit) || 1;

    return res.status(200).json({
      success: true,
      message: "Counselling assignments fetched successfully",
      count: assignments.length,
      total,
      page,
      totalPages,
      data: assignments,
    });
  } catch (error) {
    console.error("Get counselling assignments error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch counselling assignments",
      error: error.message,
    });
  }
};

// ==========================================
// 2. GET SINGLE ASSIGNMENT DETAILS BY ID
// GET /api/counselling-assignments/:id
// ==========================================
exports.getAssignmentById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid assignment ID format.",
      });
    }

    const assignment = await CounsellingAssignment.findById(id)
      .populate({
        path: "counsellingRequest",
        select:
          "requestNumber student academicYear admissionLevel status counsellingMode preferredTime budget preferredStreams preferredCourses entranceExams preferredLocations cancellationReason",
        populate: [
          { path: "student", select: "name email phone" },
          { path: "preferredStreams", select: "name code" },
          { path: "preferredCourses", select: "name code" },
        ],
      })
      .populate("counsellor", "name email phone role gender")
      .populate("assignedBy", "name email role")
      .populate("reassignedTo", "name email phone role");

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: "Counselling assignment not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Counselling assignment details fetched successfully",
      data: assignment,
    });
  } catch (error) {
    console.error("Get assignment details error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch assignment details",
      error: error.message,
    });
  }
};

// ==========================================
// 3. CREATE / ASSIGN COUNSELLOR TO REQUEST
// POST /api/counselling-assignments or /assignCounsellor
// ==========================================
exports.createAssignment = async (req, res) => {
  try {
    const requestId = req.body.counsellingRequest || req.body.counsellingRequestId;
    const counsellorId = req.body.counsellor || req.body.counsellorId;
    const assignmentType = req.body.assignmentType || "manual";

    // 1. Validate inputs
    if (!requestId || !counsellorId) {
      return res.status(400).json({
        success: false,
        message: "Both counsellingRequest and counsellor are required.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(requestId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid counsellingRequest ID format.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(counsellorId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid counsellor ID format.",
      });
    }

    // 2. Check if the counselling request exists
    const request = await CounsellingRequest.findById(requestId);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Counselling request not found.",
      });
    }

    // 3. Check if the counsellor exists and is valid (active staff)
    const counsellor = await User.findById(counsellorId);
    if (!counsellor) {
      return res.status(404).json({
        success: false,
        message: "Counsellor user account not found.",
      });
    }

    const isEligibleCounsellor =
      counsellor.role === "admin" ||
      counsellor.role === "superAdmin" ||
      (counsellor.permissions && counsellor.permissions.includes("counsellingRequests.view"));

    if (!isEligibleCounsellor || counsellor.status === "inactive") {
      return res.status(400).json({
        success: false,
        message: "Selected user is not an active staff member eligible to act as counsellor.",
      });
    }

    // 4. Prevent duplicate active assignments for the same request
    const existingActive = await CounsellingAssignment.findOne({
      counsellingRequest: requestId,
      status: "active",
    });

    if (existingActive) {
      return res.status(400).json({
        success: false,
        message:
          "This counselling request already has an active counsellor assigned. Please use the reassign action instead.",
      });
    }

    // 5. Always get assignedBy from authenticated user (never trust frontend)
    const assignedByUserId = (req.user && req.user._id) || req.userId;

    // 6. Create the assignment
    const newAssignment = new CounsellingAssignment({
      counsellingRequest: requestId,
      counsellor: counsellorId,
      assignedBy: assignedByUserId,
      assignedAt: new Date(),
      assignmentType: assignmentType === "automatic" ? "automatic" : "manual",
      status: "active",
    });

    await newAssignment.save();

    // 7. Update related CounsellingRequest status from 'new' / 'contact_pending' to 'assigned'
    if (request.status === "new" || request.status === "contact_pending") {
      request.status = "assigned";
      await request.save();
    }

    // 8. Populate response
    const populated = await CounsellingAssignment.findById(newAssignment._id)
      .populate({
        path: "counsellingRequest",
        select: "requestNumber student academicYear admissionLevel status counsellingMode",
        populate: { path: "student", select: "name email phone" },
      })
      .populate("counsellor", "name email phone role gender")
      .populate("assignedBy", "name email role");

    return res.status(201).json({
      success: true,
      message: `Counsellor ${counsellor.name} successfully assigned to request #${request.requestNumber}`,
      data: populated,
    });
  } catch (error) {
    console.error("Create counselling assignment error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to create counselling assignment",
      error: error.message,
    });
  }
};

// Aliased export for backwards compatibility
exports.assignCounsellor = exports.createAssignment;

// ==========================================
// 4. REASSIGN COUNSELLOR
// PATCH /api/counselling-assignments/:id/reassign or PUT /reassignCounsellor/:id
// ==========================================
exports.reassignCounsellor = async (req, res) => {
  try {
    const { id } = req.params;
    const newCounsellorId =
      req.body.newCounsellorId || req.body.newCounsellor || req.body.counsellor;
    const reassignmentReason = req.body.reassignmentReason;

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid assignment ID format.",
      });
    }

    if (!newCounsellorId || !mongoose.Types.ObjectId.isValid(newCounsellorId)) {
      return res.status(400).json({
        success: false,
        message: "A valid new counsellor ID is required for reassignment.",
      });
    }

    // 1. Find the current assignment
    const currentAssignment = await CounsellingAssignment.findById(id).populate(
      "counsellingRequest"
    );

    if (!currentAssignment) {
      return res.status(404).json({
        success: false,
        message: "Counselling assignment not found.",
      });
    }

    if (currentAssignment.status !== "active") {
      return res.status(400).json({
        success: false,
        message: `Cannot reassign an assignment that is already '${currentAssignment.status}'.`,
      });
    }

    // 2. Prevent reassigning to the exact same counsellor
    if (String(currentAssignment.counsellor) === String(newCounsellorId)) {
      return res.status(400).json({
        success: false,
        message: "The new counsellor must be different from the currently assigned counsellor.",
      });
    }

    // 3. Validate new counsellor account
    const newCounsellor = await User.findById(newCounsellorId);
    if (!newCounsellor || newCounsellor.status === "inactive") {
      return res.status(404).json({
        success: false,
        message: "New counsellor user account not found or is currently inactive.",
      });
    }

    // 4. Update current assignment (Keep history - do not delete)
    currentAssignment.status = "reassigned";
    currentAssignment.reassignedTo = newCounsellorId;
    currentAssignment.reassignmentReason =
      reassignmentReason && reassignmentReason.trim()
        ? reassignmentReason.trim()
        : "Administrative reassignment";
    currentAssignment.endedAt = new Date();
    await currentAssignment.save();

    // 5. Create new active assignment
    const assignedByUserId = (req.user && req.user._id) || req.userId;
    const nextAssignment = new CounsellingAssignment({
      counsellingRequest: currentAssignment.counsellingRequest._id || currentAssignment.counsellingRequest,
      counsellor: newCounsellorId,
      assignedBy: assignedByUserId,
      assignedAt: new Date(),
      assignmentType: "manual",
      status: "active",
    });

    await nextAssignment.save();

    const populated = await CounsellingAssignment.findById(nextAssignment._id)
      .populate({
        path: "counsellingRequest",
        select: "requestNumber student academicYear admissionLevel status",
        populate: { path: "student", select: "name email phone" },
      })
      .populate("counsellor", "name email phone role gender")
      .populate("assignedBy", "name email role");

    return res.status(200).json({
      success: true,
      message: `Counsellor successfully reassigned to ${newCounsellor.name}!`,
      data: populated,
    });
  } catch (error) {
    console.error("Reassign counsellor error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to reassign counsellor",
      error: error.message,
    });
  }
};

// ==========================================
// 5. COMPLETE COUNSELLING ASSIGNMENT
// PATCH /api/counselling-assignments/:id/complete or PUT /completeCounsellingAssignment/:id
// ==========================================
exports.completeAssignment = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid assignment ID format.",
      });
    }

    const assignment = await CounsellingAssignment.findById(id).populate("counsellingRequest");
    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: "Counselling assignment not found.",
      });
    }

    if (assignment.status === "completed") {
      return res.status(400).json({
        success: false,
        message: "This counselling assignment is already completed.",
      });
    }

    // 1. Mark assignment as completed (Keep history)
    assignment.status = "completed";
    assignment.endedAt = new Date();
    await assignment.save();

    // 2. Also update request status if appropriate
    const requestId = assignment.counsellingRequest?._id || assignment.counsellingRequest;
    if (requestId) {
      await CounsellingRequest.findByIdAndUpdate(requestId, {
        status: "recommendations_shared",
      });
    }

    const populated = await CounsellingAssignment.findById(assignment._id)
      .populate({
        path: "counsellingRequest",
        select: "requestNumber student academicYear admissionLevel status",
        populate: { path: "student", select: "name email phone" },
      })
      .populate("counsellor", "name email phone role gender")
      .populate("assignedBy", "name email role");

    return res.status(200).json({
      success: true,
      message: "Counselling consultation assignment marked as completed successfully.",
      data: populated,
    });
  } catch (error) {
    console.error("Complete assignment error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to complete counselling assignment",
      error: error.message,
    });
  }
};

// ==========================================
// 6. GET ALL AVAILABLE COUNSELLORS / OFFICERS
// GET /api/counselling-assignments/counsellors or /api/counsellors
// ==========================================
exports.getCounsellors = async (req, res) => {
  try {
    // Fetch users eligible to counsel (admin, superAdmin, or users with counselling role)
    const counsellors = await User.find(
      {
        role: { $in: ["admin", "superAdmin"] },
        status: "active",
      },
      { name: 1, email: 1, phone: 1, role: 1, gender: 1 }
    ).sort({ name: 1 });

    return res.status(200).json({
      success: true,
      message: "Available counsellors fetched successfully",
      count: counsellors.length,
      data: counsellors,
    });
  } catch (error) {
    console.error("Get counsellors error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch counsellors",
      error: error.message,
    });
  }
};

// Aliased export for backwards compatibility
exports.getAllCounsellors = exports.getCounsellors;

// ==========================================
// 7. GET CANDIDATE'S OWN ASSIGNMENTS (STUDENT)
// GET /api/counselling-assignments/my or /getMyCounsellingAssignments
// ==========================================
exports.getMyAssignments = async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please sign in.",
      });
    }

    const studentRequests = await CounsellingRequest.find({ student: req.userId }).select("_id");
    const requestIds = studentRequests.map((r) => r._id);

    const assignments = await CounsellingAssignment.find({
      counsellingRequest: { $in: requestIds },
    })
      .populate({
        path: "counsellingRequest",
        select:
          "requestNumber academicYear admissionLevel counsellingMode preferredTime status budget preferredStreams preferredCourses",
        populate: [
          { path: "preferredStreams", select: "name code" },
          { path: "preferredCourses", select: "name code" },
        ],
      })
      .populate("counsellor", "name email phone role gender")
      .populate("assignedBy", "name email role")
      .populate("reassignedTo", "name email phone role")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: "Your counselling assignments fetched successfully",
      count: assignments.length,
      data: assignments,
    });
  } catch (error) {
    console.error("Get my assignments error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch counselling assignments",
      error: error.message,
    });
  }
};

// ==========================================
// 8. GET ACTIVE ASSIGNMENT FOR SPECIFIC REQUEST
// GET /api/counselling-assignments/by-request/:requestId
// ==========================================
exports.getAssignmentByRequestId = async (req, res) => {
  try {
    const { requestId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(requestId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request ID format.",
      });
    }

    const assignment = await CounsellingAssignment.findOne({
      counsellingRequest: requestId,
      status: "active",
    })
      .populate("counsellor", "name email phone role gender")
      .populate("assignedBy", "name email role")
      .populate("reassignedTo", "name email phone role")
      .populate({
        path: "counsellingRequest",
        select:
          "requestNumber student academicYear admissionLevel counsellingMode preferredTime status",
      });

    if (!assignment) {
      return res.status(200).json({
        success: true,
        message: "No active counsellor assigned yet for this request",
        data: null,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Active counsellor assignment fetched successfully",
      data: assignment,
    });
  } catch (error) {
    console.error("Get assignment by request error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch counsellor assignment",
      error: error.message,
    });
  }
};
