const { CounsellingRequest, CounsellingAssignment, EntranceExam, Stream, Course, User } = require("../models");

// ==========================================
// 1. CREATE COUNSELLING REQUEST (STUDENT USER)
// POST /api/counselling-requests or /createCounsellingRequest
// ==========================================
exports.createCounsellingRequest = async (req, res) => {
  try {
    // 1. Verify user is authenticated
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please sign in as a student.",
      });
    }

    const {
      academicYear,
      admissionLevel,
      preferredStreams,
      preferredCourses,
      preferredLocations,
      budget,
      entranceExams,
      counsellingMode,
      preferredTime,
      preferredCounsellorId,
    } = req.body;

    // 2. Validate required fields
    if (!academicYear || !academicYear.trim()) {
      return res.status(400).json({
        success: false,
        message: "Academic year is required (e.g., 2026-27).",
      });
    }

    const validLevels = ["UG", "PG", "Diploma", "Doctorate", "Other"];
    if (!admissionLevel || !validLevels.includes(admissionLevel)) {
      return res.status(400).json({
        success: false,
        message: `Admission level must be one of: ${validLevels.join(", ")}`,
      });
    }

    // Validate budget
    if (budget) {
      if (budget.min !== undefined && Number(budget.min) < 0) {
        return res.status(400).json({
          success: false,
          message: "Minimum budget cannot be negative.",
        });
      }
      if (budget.max !== undefined && Number(budget.max) < 0) {
        return res.status(400).json({
          success: false,
          message: "Maximum budget cannot be negative.",
        });
      }
      if (
        budget.min !== undefined &&
        budget.max !== undefined &&
        Number(budget.max) > 0 &&
        Number(budget.min) > Number(budget.max)
      ) {
        return res.status(400).json({
          success: false,
          message: "Minimum budget cannot exceed maximum budget.",
        });
      }
    }

    // 3. Generate unique human-readable request number (Backend generated)
    const yearPrefix = academicYear.split(/[-–/]/)[0].trim() || "2026";
    const randomDigits = Math.floor(1000 + Math.random() * 9000);
    const timeSuffix = Date.now().toString().slice(-4);
    const requestNumber = `CR-${yearPrefix}-${timeSuffix}${randomDigits}`;

    // 4. Sanitize and format entrance exams (handle ObjectId or string lookup gracefully)
    const formattedEntranceExams = [];
    if (Array.isArray(entranceExams) && entranceExams.length > 0) {
      for (const item of entranceExams) {
        let examId = null;
        if (item.exam) {
          if (String(item.exam).match(/^[0-9a-fA-F]{24}$/)) {
            examId = item.exam;
          } else if (typeof item.exam === "string" && item.exam.trim()) {
            const cleanExamName = item.exam.trim();
            let foundExam = await EntranceExam.findOne({
              name: new RegExp(`^${cleanExamName}$`, "i"),
            });
            if (!foundExam) {
              foundExam = await EntranceExam.create({
                name: cleanExamName,
                code: cleanExamName.toUpperCase().replace(/\s+/g, "_"),
                admissionLevel: admissionLevel || "UG",
              });
            }
            examId = foundExam._id;
          }
        }

        if (examId) {
          formattedEntranceExams.push({
            exam: examId,
            score: item.score !== undefined && item.score !== "" ? Number(item.score) : undefined,
            percentile: item.percentile !== undefined && item.percentile !== "" ? Number(item.percentile) : undefined,
            rank: item.rank !== undefined && item.rank !== "" ? Number(item.rank) : undefined,
            year: item.year !== undefined && item.year !== "" ? Number(item.year) : new Date().getFullYear(),
          });
        }
      }
    }

    // 5. Sanitize preferred locations: array of { city, state, country }
    const formattedLocations = [];
    if (Array.isArray(preferredLocations)) {
      for (const loc of preferredLocations) {
        if (typeof loc === "string" && loc.trim()) {
          formattedLocations.push({ city: loc.trim(), state: "", country: "India" });
        } else if (loc && typeof loc === "object") {
          formattedLocations.push({
            city: loc.city ? String(loc.city).trim() : "",
            state: loc.state ? String(loc.state).trim() : "",
            country: loc.country ? String(loc.country).trim() : "India",
          });
        }
      }
    }

    // 6. Format budget
    const formattedBudget = {
      min: budget?.min !== undefined && budget.min !== "" ? Math.max(0, Number(budget.min)) : 0,
      max: budget?.max !== undefined && budget.max !== "" ? Math.max(0, Number(budget.max)) : 0,
      currency: budget?.currency ? String(budget.currency).trim().toUpperCase() : "INR",
    };

    // 7. Format preferred time
    let formattedPreferredTime = undefined;
    if (preferredTime) {
      formattedPreferredTime = {
        date: preferredTime.date ? new Date(preferredTime.date) : new Date(),
        timezone: preferredTime.timezone ? String(preferredTime.timezone).trim() : "Asia/Kolkata",
      };
    }

    // 8. Validate Counselling Mode
    const validModes = ["phone", "video", "in_person", "chat"];
    const mode = validModes.includes(counsellingMode) ? counsellingMode : "phone";

    // 9. Create new CounsellingRequest (Never trust frontend for student, status, priority, requestNumber)
    const newRequest = new CounsellingRequest({
      requestNumber,
      student: req.userId,
      academicYear: academicYear.trim(),
      admissionLevel,
      preferredStreams: Array.isArray(preferredStreams)
        ? preferredStreams.filter((id) => String(id).match(/^[0-9a-fA-F]{24}$/))
        : [],
      preferredCourses: Array.isArray(preferredCourses)
        ? preferredCourses.filter((id) => String(id).match(/^[0-9a-fA-F]{24}$/))
        : [],
      preferredLocations: formattedLocations,
      budget: formattedBudget,
      entranceExams: formattedEntranceExams,
      counsellingMode: mode,
      preferredTime: formattedPreferredTime,
      source: "website",
      priority: "normal",
      status: "new",
    });

    await newRequest.save();

    // 10. Optional Counsellor Assignment (preferred or automatic routing)
    try {
      let assignedCounsellor = null;
      let assignmentType = "automatic";

      if (preferredCounsellorId && String(preferredCounsellorId).match(/^[0-9a-fA-F]{24}$/)) {
        assignedCounsellor = await User.findOne({
          _id: preferredCounsellorId,
          role: { $in: ["admin", "superAdmin"] },
          status: "active",
        });
        if (assignedCounsellor) {
          assignmentType = "manual";
        }
      }

      if (!assignedCounsellor) {
        assignedCounsellor =
          (await User.findOne({
            role: { $in: ["admin", "superAdmin"] },
            status: "active",
            email: { $ne: "superadmin@medcounsel.org" },
          })) ||
          (await User.findOne({
            role: { $in: ["admin", "superAdmin"] },
            status: "active",
          }));
      }

      if (assignedCounsellor) {
        await CounsellingAssignment.create({
          counsellingRequest: newRequest._id,
          counsellor: assignedCounsellor._id,
          assignedBy: req.userId || assignedCounsellor._id,
          assignedAt: new Date(),
          assignmentType,
          status: "active",
        });
        newRequest.status = "assigned";
        await newRequest.save();
      }
    } catch (assignErr) {
      console.warn("Counsellor assignment note:", assignErr.message);
    }

    // 11. Return created document
    const populatedRequest = await CounsellingRequest.findById(newRequest._id)
      .populate("preferredStreams", "name slug")
      .populate("preferredCourses", "name code")
      .populate("entranceExams.exam", "name code conductingBody maxScore")
      .populate("student", "name email phone")
      .lean();

    return res.status(201).json({
      success: true,
      message: `Counselling consultation request submitted successfully! Generated Request Number: ${newRequest.requestNumber}`,
      requestNumber: newRequest.requestNumber,
      data: populatedRequest,
    });
  } catch (error) {
    console.error("Create counselling request error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to submit counselling request",
      error: error.message,
    });
  }
};

// ==========================================
// 2. GET LOGGED-IN STUDENT'S OWN REQUESTS
// GET /api/counselling-requests/my-requests or /api/counselling-requests/my
// ==========================================
exports.getMyCounsellingRequests = async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const requests = await CounsellingRequest.find({ student: req.userId })
      .populate("preferredStreams", "name slug")
      .populate("preferredCourses", "name code")
      .populate("entranceExams.exam", "name code conductingBody maxScore")
      .sort({ createdAt: -1 })
      .lean();

    // Look up active counsellor assignments for these requests
    const requestIds = requests.map((r) => r._id);
    const assignments = await CounsellingAssignment.find({
      counsellingRequest: { $in: requestIds },
    })
      .populate("counsellor", "name email phone role gender")
      .populate("assignedBy", "name email role")
      .populate("reassignedTo", "name email phone role")
      .sort({ createdAt: -1 })
      .lean();

    const assignmentMap = {};
    for (const a of assignments) {
      const reqIdStr = String(a.counsellingRequest);
      if (!assignmentMap[reqIdStr] || a.status === "active") {
        assignmentMap[reqIdStr] = a;
      }
    }

    const requestsWithAssignments = requests.map((r) => ({
      ...r,
      activeAssignment: assignmentMap[String(r._id)] || null,
    }));

    return res.status(200).json({
      success: true,
      message: "Student counselling requests fetched successfully",
      count: requestsWithAssignments.length,
      data: requestsWithAssignments,
    });
  } catch (error) {
    console.error("Get my counselling requests error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch your counselling requests",
      error: error.message,
    });
  }
};

// ==========================================
// 3. GET ONE STUDENT REQUEST BELONGING TO LOGGED-IN STUDENT
// GET /api/counselling-requests/my-requests/:id
// ==========================================
exports.getMyCounsellingRequestById = async (req, res) => {
  try {
    const { id } = req.params;

    let query = { student: req.userId };
    if (String(id).match(/^[0-9a-fA-F]{24}$/)) {
      query._id = id;
    } else {
      query.requestNumber = id.trim();
    }

    const foundRequest = await CounsellingRequest.findOne(query)
      .populate("student", "name email phone role status")
      .populate("preferredStreams", "name slug")
      .populate("preferredCourses", "name code")
      .populate("entranceExams.exam", "name code conductingBody maxScore")
      .lean();

    if (!foundRequest) {
      return res.status(404).json({
        success: false,
        message: "Counselling request not found or does not belong to your account.",
      });
    }

    // Attach active assignment
    const activeAssignment = await CounsellingAssignment.findOne({
      counsellingRequest: foundRequest._id,
      status: "active",
    })
      .populate("counsellor", "name email phone role gender")
      .populate("assignedBy", "name email role")
      .lean();

    foundRequest.activeAssignment = activeAssignment || null;

    return res.status(200).json({
      success: true,
      message: "Counselling request details fetched successfully",
      data: foundRequest,
    });
  } catch (error) {
    console.error("Get student counselling request by id error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch counselling request details",
      error: error.message,
    });
  }
};

// ==========================================
// 4. CANCEL COUNSELLING REQUEST (STUDENT)
// PATCH /api/counselling-requests/:id/cancel
// ==========================================
exports.cancelCounsellingRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { cancellationReason } = req.body;

    const foundRequest = await CounsellingRequest.findById(id);

    if (!foundRequest) {
      return res.status(404).json({
        success: false,
        message: "Counselling request not found",
      });
    }

    // Access control: Ensure student owns the request or user is admin
    const isOwner = String(foundRequest.student) === String(req.userId);
    const isAdmin = req.userRole === "superAdmin" || req.userRole === "admin";

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You can only cancel your own counselling requests.",
      });
    }

    if (foundRequest.status === "closed" || foundRequest.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: `Request is already ${foundRequest.status} and cannot be cancelled.`,
      });
    }

    foundRequest.status = "cancelled";
    foundRequest.closedAt = new Date();
    foundRequest.cancellationReason = cancellationReason ? cancellationReason.trim() : "Cancelled by student";

    await foundRequest.save();

    return res.status(200).json({
      success: true,
      message: "Counselling request cancelled successfully",
      data: foundRequest,
    });
  } catch (error) {
    console.error("Cancel counselling request error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to cancel counselling request",
      error: error.message,
    });
  }
};

// ==========================================
// 5. GET ALL ENTRANCE EXAMS CATALOG
// GET /api/entrance-exams
// ==========================================
exports.getAllEntranceExams = async (req, res) => {
  try {
    const exams = await EntranceExam.find({ status: { $ne: "inactive" } }).sort({ name: 1 });

    return res.status(200).json({
      success: true,
      message: "Entrance exams fetched successfully",
      count: exams.length,
      data: exams,
    });
  } catch (error) {
    console.error("Get entrance exams error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch entrance exams",
      error: error.message,
    });
  }
};

// ==========================================
// 6. ADMIN: GET ALL COUNSELLING REQUESTS (PAGINATED & FILTERED)
// GET /api/admin/counselling-requests or /api/counselling-requests
// ==========================================
exports.getAllCounsellingRequests = async (req, res) => {
  try {
    const { status, admissionLevel, priority, academicYear, search } = req.query;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.max(1, parseInt(req.query.limit) || 10);
    const skip = (page - 1) * limit;

    const filter = {};
    if (status && status !== "all") {
      filter.status = status;
    }
    if (admissionLevel && admissionLevel !== "all") {
      filter.admissionLevel = admissionLevel;
    }
    if (priority && priority !== "all") {
      filter.priority = priority;
    }
    if (academicYear && academicYear !== "all") {
      filter.academicYear = academicYear;
    }

    if (search && search.trim()) {
      const q = search.trim();
      const matchingUsers = await User.find({
        $or: [
          { name: { $regex: q, $options: "i" } },
          { email: { $regex: q, $options: "i" } },
        ],
      }).select("_id");
      const userIds = matchingUsers.map((u) => u._id);

      filter.$or = [
        { requestNumber: { $regex: q, $options: "i" } },
        { academicYear: { $regex: q, $options: "i" } },
        { student: { $in: userIds } },
      ];
    }

    const totalCount = await CounsellingRequest.countDocuments(filter);
    const requests = await CounsellingRequest.find(filter)
      .populate("student", "name email phone")
      .populate("preferredStreams", "name slug")
      .populate("preferredCourses", "name code")
      .populate("entranceExams.exam", "name code conductingBody maxScore")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    // Fetch active assignments for these requests
    const requestIds = requests.map((r) => r._id);
    const activeAssignments = await CounsellingAssignment.find({
      counsellingRequest: { $in: requestIds },
      status: "active",
    })
      .populate("counsellor", "name email phone role gender")
      .populate("assignedBy", "name email role")
      .lean();

    const assignmentMap = {};
    activeAssignments.forEach((assignment) => {
      assignmentMap[String(assignment.counsellingRequest)] = assignment;
    });

    const requestsWithAssignments = requests.map((r) => ({
      ...r,
      activeAssignment: assignmentMap[String(r._id)] || null,
    }));

    return res.status(200).json({
      success: true,
      message: "All counselling requests fetched successfully",
      count: totalCount,
      totalPages: Math.ceil(totalCount / limit) || 1,
      currentPage: page,
      limit,
      data: requestsWithAssignments,
    });
  } catch (error) {
    console.error("Get all counselling requests error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch counselling requests",
      error: error.message,
    });
  }
};

// ==========================================
// 7. ADMIN: GET SINGLE COUNSELLING REQUEST DETAILS
// GET /api/admin/counselling-requests/:id or /api/counselling-requests/:id
// ==========================================
exports.getCounsellingRequestById = async (req, res) => {
  try {
    const { id } = req.params;

    let query = {};
    if (String(id).match(/^[0-9a-fA-F]{24}$/)) {
      query._id = id;
    } else {
      query.requestNumber = id.trim();
    }

    const foundRequest = await CounsellingRequest.findOne(query)
      .populate("student", "name email phone role status")
      .populate("preferredStreams", "name slug")
      .populate("preferredCourses", "name code")
      .populate("entranceExams.exam", "name code conductingBody maxScore")
      .lean();

    if (!foundRequest) {
      return res.status(404).json({
        success: false,
        message: "Counselling request not found",
      });
    }

    // Access control: Ensure student owns the request or user is admin/superAdmin
    const isOwner = String(foundRequest.student?._id || foundRequest.student) === String(req.userId);
    const isAdmin = req.userRole === "superAdmin" || req.userRole === "admin";

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You are not authorized to view this counselling request.",
      });
    }

    // Attach active assignment & history
    const assignments = await CounsellingAssignment.find({
      counsellingRequest: foundRequest._id,
    })
      .populate("counsellor", "name email phone role gender")
      .populate("assignedBy", "name email role")
      .populate("reassignedTo", "name email phone role")
      .sort({ createdAt: -1 })
      .lean();

    foundRequest.activeAssignment = assignments.find((a) => a.status === "active") || null;
    foundRequest.assignmentHistory = assignments;

    return res.status(200).json({
      success: true,
      message: "Counselling request details fetched successfully",
      data: foundRequest,
    });
  } catch (error) {
    console.error("Get counselling request by id error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch counselling request details",
      error: error.message,
    });
  }
};

// ==========================================
// 8. ADMIN: UPDATE COUNSELLING REQUEST STATUS
// PATCH /api/admin/counselling-requests/:id/status or /api/counselling-requests/:id/status
// ==========================================
exports.updateCounsellingRequestStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, priority, cancellationReason } = req.body;

    const validStatuses = [
      "new",
      "assigned",
      "contact_pending",
      "in_progress",
      "recommendations_shared",
      "converted",
      "closed",
      "cancelled",
    ];

    const foundRequest = await CounsellingRequest.findById(id);

    if (!foundRequest) {
      return res.status(404).json({
        success: false,
        message: "Counselling request not found",
      });
    }

    if (status) {
      if (!validStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: `Invalid status. Allowed values: ${validStatuses.join(", ")}`,
        });
      }
      foundRequest.status = status;
      if (status === "closed") {
        foundRequest.closedAt = new Date();
      }
      if (status === "cancelled") {
        foundRequest.closedAt = new Date();
        if (cancellationReason) {
          foundRequest.cancellationReason = cancellationReason.trim();
        }
      }
    }

    if (priority) {
      const validPriorities = ["low", "normal", "high"];
      if (validPriorities.includes(priority)) {
        foundRequest.priority = priority;
      }
    }

    if (cancellationReason && status !== "cancelled") {
      foundRequest.cancellationReason = cancellationReason.trim();
    }

    await foundRequest.save();

    return res.status(200).json({
      success: true,
      message: `Counselling request status updated to '${foundRequest.status}' successfully`,
      data: foundRequest,
    });
  } catch (error) {
    console.error("Update counselling request status error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update counselling request status",
      error: error.message,
    });
  }
};

// ==========================================
// 9. ADMIN: UPDATE COUNSELLING REQUEST PRIORITY
// PATCH /api/admin/counselling-requests/:id/priority
// ==========================================
exports.updateCounsellingRequestPriority = async (req, res) => {
  try {
    const { id } = req.params;
    const { priority } = req.body;

    const validPriorities = ["low", "normal", "high"];
    if (!priority || !validPriorities.includes(priority)) {
      return res.status(400).json({
        success: false,
        message: `Priority must be one of: ${validPriorities.join(", ")}`,
      });
    }

    const foundRequest = await CounsellingRequest.findById(id);

    if (!foundRequest) {
      return res.status(404).json({
        success: false,
        message: "Counselling request not found",
      });
    }

    foundRequest.priority = priority;
    await foundRequest.save();

    return res.status(200).json({
      success: true,
      message: `Counselling request priority updated to '${priority}' successfully`,
      data: foundRequest,
    });
  } catch (error) {
    console.error("Update counselling request priority error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update counselling request priority",
      error: error.message,
    });
  }
};
