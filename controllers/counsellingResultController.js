const {
  CounsellingRequest,
  Subscription,
  College,
  Course,
  CounsellingNote,
  CounsellingAssignment,
  User,
} = require("../models");
const { isSuperAdminUser } = require("../middlewares/authMiddleware");

// ==========================================
// 1. GET COUNSELLING RESULTS (STUDENT / ADMIN)
// GET /api/counselling-requests/:id/results
// Strictly protected by Backend Premium Subscription Entitlement
// ==========================================
exports.getCounsellingResults = async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please sign in.",
      });
    }

    const { id } = req.params;

    // 1. Fetch Counselling Request
    let request;
    if (String(id).match(/^[0-9a-fA-F]{24}$/)) {
      request = await CounsellingRequest.findById(id)
        .populate("preferredStreams", "name slug")
        .populate("preferredCourses", "name code")
        .populate("entranceExams.exam", "name code conductingBody maxScore");
    } else {
      // Lookup by human-readable requestNumber
      request = await CounsellingRequest.findOne({ requestNumber: id })
        .populate("preferredStreams", "name slug")
        .populate("preferredCourses", "name code")
        .populate("entranceExams.exam", "name code conductingBody maxScore");
    }

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Counselling request not found.",
      });
    }

    // 2. Ownership & Security Check
    const isStaff =
      req.userRole === "admin" ||
      req.userRole === "superadmin" ||
      isSuperAdminUser(req.user, req.userRole);

    if (!isStaff && String(request.student) !== String(req.userId)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You are only authorized to view your own counselling requests.",
      });
    }

    // 3. Premium Subscription Entitlement Check (Students only; Staff bypasses for case management)
    let activeSub = null;
    if (!isStaff) {
      const now = new Date();
      activeSub = await Subscription.findOne({
        student: req.userId,
        status: "active",
        expiryDate: { $gt: now },
      })
        .populate("plan", "name code price features tierLevel")
        .sort({ expiryDate: -1 });

      if (!activeSub) {
        // LOCKED: Student does not have an active Premium plan
        return res.status(403).json({
          success: false,
          isLocked: true,
          message:
            "Your Counselling Results Are Locked. Purchase a Premium Plan to unlock your counselling results and personalized college recommendations.",
          requestSummary: {
            id: request._id,
            requestNumber: request.requestNumber,
            academicYear: request.academicYear,
            admissionLevel: request.admissionLevel,
            status: request.status,
            createdAt: request.createdAt,
          },
        });
      }
    }

    // 4. Check if Counselling Results are Ready
    const isPublished =
      request.recommendationsPublished === true ||
      request.status === "recommendations_shared" ||
      request.status === "converted" ||
      request.status === "closed";

    const hasRecommendations =
      Array.isArray(request.recommendedColleges) && request.recommendedColleges.length > 0;

    // Check for student-visible notes authored by counsellors
    const studentNotes = await CounsellingNote.find({
      counsellingRequest: request._id,
      visibility: "student_visible",
      isDeleted: false,
    })
      .populate("author", "name qualification specialization")
      .sort({ createdAt: -1 })
      .lean();

    if (!isPublished && !hasRecommendations && studentNotes.length === 0) {
      // Results NOT READY yet
      return res.status(200).json({
        success: true,
        isLocked: false,
        isReady: false,
        message:
          "Your counselling request is being reviewed. Results will be available once the counselling team completes the process.",
        data: {
          id: request._id,
          requestNumber: request.requestNumber,
          academicYear: request.academicYear,
          admissionLevel: request.admissionLevel,
          status: request.status,
          priority: request.priority,
          preferredStreams: request.preferredStreams,
          preferredCourses: request.preferredCourses,
          entranceExams: request.entranceExams,
          budget: request.budget,
          preferredLocations: request.preferredLocations,
          counsellingMode: request.counsellingMode,
          preferredTime: request.preferredTime,
          createdAt: request.createdAt,
          subscription: activeSub ? { planName: activeSub.plan?.name, expiryDate: activeSub.expiryDate } : null,
        },
      });
    }

    // 5. Populate full recommendation dossier
    const fullyPopulatedRequest = await CounsellingRequest.findById(request._id)
      .populate({
        path: "recommendedColleges.college",
        select: "name slug location collegeType ownership rating contact website logo",
      })
      .populate({
        path: "recommendedColleges.course",
        select: "name code duration eligibility",
      })
      .populate("preferredStreams", "name slug")
      .populate("preferredCourses", "name code")
      .populate("entranceExams.exam", "name code conductingBody maxScore")
      .populate("recommendationsPublishedBy", "name email qualification")
      .lean();

    // Fetch assigned counsellor info
    const assignment = await CounsellingAssignment.findOne({
      counsellingRequest: request._id,
      status: { $in: ["active", "completed"] },
    })
      .populate("counsellor", "name email phone qualification specialization experience avatar")
      .lean();

    return res.status(200).json({
      success: true,
      isLocked: false,
      isReady: true,
      message: "Counselling recommendation dossier retrieved successfully.",
      data: {
        id: fullyPopulatedRequest._id,
        requestNumber: fullyPopulatedRequest.requestNumber,
        academicYear: fullyPopulatedRequest.academicYear,
        admissionLevel: fullyPopulatedRequest.admissionLevel,
        status: fullyPopulatedRequest.status,
        preferredStreams: fullyPopulatedRequest.preferredStreams,
        preferredCourses: fullyPopulatedRequest.preferredCourses,
        preferredLocations: fullyPopulatedRequest.preferredLocations,
        budget: fullyPopulatedRequest.budget,
        entranceExams: fullyPopulatedRequest.entranceExams,
        counsellingMode: fullyPopulatedRequest.counsellingMode,
        preferredTime: fullyPopulatedRequest.preferredTime,
        recommendedColleges: fullyPopulatedRequest.recommendedColleges || [],
        counsellorRemarks: fullyPopulatedRequest.counsellorRemarks || "",
        recommendationsSummary: fullyPopulatedRequest.recommendationsSummary || "",
        recommendationsPublishedAt: fullyPopulatedRequest.recommendationsPublishedAt,
        recommendationsPublishedBy: fullyPopulatedRequest.recommendationsPublishedBy,
        studentNotes,
        assignedCounsellor: assignment ? assignment.counsellor : null,
        subscription: activeSub ? { planName: activeSub.plan?.name, expiryDate: activeSub.expiryDate } : null,
        createdAt: fullyPopulatedRequest.createdAt,
      },
    });
  } catch (error) {
    console.error("Get counselling results error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve counselling results",
      error: error.message,
    });
  }
};

// ==========================================
// 2. PUBLISH RECOMMENDATIONS (COUNSELLOR / ADMIN)
// POST /api/admin/counselling-requests/:id/recommendations
// ==========================================
exports.publishRecommendations = async (req, res) => {
  try {
    const { id } = req.params;
    const { recommendedColleges, recommendationsSummary, counsellorRemarks } = req.body;

    const request = await CounsellingRequest.findById(id);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Counselling request not found.",
      });
    }

    // Format recommended colleges
    const formattedColleges = [];
    if (Array.isArray(recommendedColleges)) {
      for (const item of recommendedColleges) {
        if (item.college) {
          formattedColleges.push({
            college: item.college,
            course: item.course || null,
            quota: item.quota ? String(item.quota).trim() : "All India Quota (AIQ)",
            remarks: item.remarks ? String(item.remarks).trim() : "",
            estimatedFee: item.estimatedFee ? Number(item.estimatedFee) : undefined,
            matchScore: item.matchScore ? Number(item.matchScore) : 90,
          });
        }
      }
    }

    request.recommendedColleges = formattedColleges;
    if (recommendationsSummary !== undefined) request.recommendationsSummary = recommendationsSummary.trim();
    if (counsellorRemarks !== undefined) request.counsellorRemarks = counsellorRemarks.trim();
    request.recommendationsPublished = true;
    request.recommendationsPublishedAt = new Date();
    request.recommendationsPublishedBy = req.userId;
    request.status = "recommendations_shared";

    await request.save();

    const populated = await CounsellingRequest.findById(request._id)
      .populate("recommendedColleges.college", "name slug location collegeType ownership")
      .populate("recommendedColleges.course", "name code");

    return res.status(200).json({
      success: true,
      message: "Counselling recommendations and college options published successfully.",
      data: populated,
    });
  } catch (error) {
    console.error("Publish recommendations error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to publish counselling recommendations",
      error: error.message,
    });
  }
};
