const {
  User,
  College,
  University,
  Role,
  Stream,
  Degree,
  Course,
  Specialization,
  StudentProfile,
  Application,
  EmailTemplate,
} = require("../models");
const { logActivity } = require("../utils/logger");

// Helper to check if all mandatory student documents are approved
const isProfileApproved = (student) => {
  if (!student.documents || student.documents.length === 0) return false;
  return student.documents.every((d) => d.status === "approved");
};

// ==========================================
// 1. ADMIN DASHBOARD STATS
// GET /api/admin/dashboard
// ==========================================
exports.getAdminDashboard = async (req, res) => {
  try {
    const [
      totalStudents,
      totalColleges,
      totalUniversities,
      totalCourses,
      totalDegrees,
      totalStreams,
      totalSpecializations,
      totalApplications,
      verifiedApplications,
      pendingApplications,
      totalEmailTemplates,
      totalRoles,
    ] = await Promise.all([
      User.countDocuments({ role: { $in: ["student", "user"] }, isDeleted: { $ne: true } }),
      College.countDocuments({ isDeleted: { $ne: true } }),
      University.countDocuments({ isDeleted: { $ne: true } }),
      Course.countDocuments({ isDeleted: { $ne: true } }),
      Degree.countDocuments({ isDeleted: { $ne: true } }),
      Stream.countDocuments({ isDeleted: { $ne: true } }),
      Specialization.countDocuments({ isDeleted: { $ne: true } }),
      Application.countDocuments({ isDeleted: { $ne: true } }),
      StudentProfile.countDocuments({ applicationStatus: "verified" }),
      StudentProfile.countDocuments({
        applicationStatus: { $in: ["submitted", "under_review"] },
      }),
      EmailTemplate.countDocuments({ isDeleted: { $ne: true } }),
      Role.countDocuments({ isDeleted: { $ne: true } }),
    ]);

    return res.json({
      success: true,
      stats: {
        totalStudents,
        totalColleges,
        totalUniversities,
        totalCourses,
        totalDegrees,
        totalStreams,
        totalSpecializations,
        totalApplications,
        verifiedApplications,
        pendingApplications,
        pendingVerifications: pendingApplications,
        totalEmailTemplates,
        totalRoles,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 2. GET STUDENTS DIRECTORY (ADMIN)
// GET /api/admin/students
// ==========================================
exports.getAdminStudents = async (req, res) => {
  try {
    const { search, status, category, page = 1, limit = 10 } = req.query;

    const query = {};
    if (status && status !== "all") {
      query.applicationStatus = status;
    }
    if (category && category !== "all") {
      query.category = category;
    }

    if (search) {
      const matched = await User.find({
        $or: [
          { name: { $regex: search, $options: "i" } },
          { email: { $regex: search, $options: "i" } },
          { phone: { $regex: search, $options: "i" } },
        ],
      }).select("_id");

      const userIds = matched.map((u) => u._id);
      query.$or = [
        { user: { $in: userIds } },
        { applicationNo: { $regex: search, $options: "i" } },
        { "entranceExam.rollNumber": { $regex: search, $options: "i" } },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const total = await StudentProfile.countDocuments(query);
    const students = await StudentProfile.find(query)
      .populate("user", "name email phone gender age")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));

    return res.json({
      success: true,
      total,
      page: Number(page),
      totalPages: Math.ceil(total / Number(limit)) || 1,
      data: students,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 3. GET SINGLE STUDENT PROFILE
// GET /api/admin/students/:id
// ==========================================
exports.getStudentById = async (req, res) => {
  try {
    const student = await StudentProfile.findById(req.params.id)
      .populate("user", "name email phone gender age createdAt")
      .populate("documents.verifiedBy", "name email");

    if (!student) {
      return res
        .status(404)
        .json({ success: false, message: "Student application profile not found." });
    }

    return res.json({ success: true, data: student });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// ==========================================
// 4. VERIFY INDIVIDUAL OR BATCH STUDENT DOCUMENTS
// PATCH /api/admin/students/:id/verify-document
// Supports both individual doc check and overall candidate verification
// ==========================================
exports.verifyDocument = async (req, res) => {
  try {
    const { docId, documentType, status, remarks, rejectionReason } = req.body;
    const targetId = req.params.id;

    // 1. Find profile by profile id or user id
    let profile = await StudentProfile.findById(targetId).populate("user", "name email");
    if (!profile) {
      profile = await StudentProfile.findOne({ user: targetId }).populate("user", "name email");
    }

    if (!profile) {
      // If no profile exists yet, create one for the user
      const user = await User.findById(targetId);
      if (!user) {
        return res.status(404).json({ success: false, message: "Student record not found." });
      }
      const appNo = `MCC-2025-${Math.floor(100000 + Math.random() * 900000)}`;
      profile = await StudentProfile.create({
        user: user._id,
        applicationNo: appNo,
        gender: user.gender,
        applicationStatus: "submitted",
      });
      profile.user = user;
    }

    const isApprove = status === "approved" || status === "verified";
    const isReject = status === "rejected";

    // 2. Case A: Batch Candidate Verification (No specific docId or docId === "all")
    if (!docId || docId === "all" || documentType === "all") {
      profile.applicationStatus = isApprove ? "verified" : isReject ? "rejected" : "under_review";
      if (profile.documents && profile.documents.length > 0) {
        profile.documents.forEach((d) => {
          d.status = isApprove ? "approved" : isReject ? "rejected" : "pending";
          if (isReject) d.rejectionReason = rejectionReason || remarks || "Documents rejected by administrator.";
          d.verifiedBy = req.user._id;
          d.verifiedAt = new Date();
        });
      }
      await profile.save();

      // Also update User isVerified flag
      if (profile.user?._id) {
        await User.findByIdAndUpdate(profile.user._id, { isVerified: isApprove });
      }

      await logActivity(
        req,
        "Verify Candidate Credentials",
        "Document Verification",
        `Admin marked candidate ${profile.user?.name || "Candidate"} as ${profile.applicationStatus}`
      );

      return res.json({
        success: true,
        message: `Candidate credentials marked as ${profile.applicationStatus}.`,
        data: profile,
      });
    }

    // 3. Case B: Single Document Verification
    const docIndex = profile.documents.findIndex(
      (d) => d.id === docId || d._id?.toString() === docId
    );
    if (docIndex === -1) {
      return res.status(404).json({ success: false, message: "Document with specified ID not found." });
    }

    profile.documents[docIndex].status = isApprove ? "approved" : "rejected";
    profile.documents[docIndex].rejectionReason = isReject ? (rejectionReason || remarks || "Document rejected.") : "";
    profile.documents[docIndex].verifiedBy = req.user._id;
    profile.documents[docIndex].verifiedAt = new Date();

    const allApproved = profile.documents.every((d) => d.status === "approved");
    const anyRejected = profile.documents.some((d) => d.status === "rejected");

    if (anyRejected) {
      profile.applicationStatus = "rejected";
    } else if (allApproved && profile.documents.length > 0) {
      profile.applicationStatus = "verified";
    } else {
      profile.applicationStatus = "under_review";
    }

    await profile.save();

    if (profile.user?._id) {
      await User.findByIdAndUpdate(profile.user._id, { isVerified: profile.applicationStatus === "verified" });
    }

    await logActivity(
      req,
      "Verify Student Document",
      "Document Verification",
      `Admin verified document '${profile.documents[docIndex].title}' for student ${profile.user?.name || "Candidate"}: ${profile.documents[docIndex].status}`
    );

    return res.json({
      success: true,
      message: `Document '${profile.documents[docIndex].title}' has been ${profile.documents[docIndex].status}.`,
      data: profile,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 5. CHECK CANDIDATE ELIGIBILITY
// GET /api/admin/students/:id/eligibility
// ==========================================
exports.checkEligibility = async (req, res) => {
  try {
    const student = await StudentProfile.findById(req.params.id).populate(
      "user",
      "name email age"
    );
    if (!student) {
      return res.status(404).json({ success: false, message: "Student profile not found." });
    }

    const checks = [];

    // Check 1: NEET Cutoff
    const isReserved = ["OBC-NCL", "SC", "ST", "PwD"].includes(student.category);
    const requiredPercentile = isReserved ? 40 : 50;
    const studentPercentile = student.entranceExam?.percentile || 0;
    const neetEligible = studentPercentile >= requiredPercentile;

    checks.push({
      criteria: `NEET UG Percentile (${isReserved ? "Reserved Category" : "General Category"})`,
      required: `>= ${requiredPercentile}th Percentile`,
      actual: `${studentPercentile}th Percentile`,
      passed: neetEligible,
      remarks: neetEligible
        ? "Meets national qualifying benchmark."
        : "Below qualifying cutoff.",
    });

    // Check 2: 12th PCB Score
    const requiredPcb = isReserved ? 40 : 50;
    const studentPcb = student.academicDetails?.class12?.pcbPercentage || 0;
    const pcbEligible = studentPcb >= requiredPcb;

    checks.push({
      criteria: "Class 12th Physics, Chemistry, Biology (PCB) Aggregate",
      required: `>= ${requiredPcb}% Aggregate`,
      actual: `${studentPcb}%`,
      passed: pcbEligible,
      remarks: pcbEligible
        ? "Meets medical admission requirement."
        : "Inadequate PCB aggregate score.",
    });

    // Check 3: Minimum Age (>= 17)
    const studentAge = student.user?.age || 18;
    const ageEligible = studentAge >= 17;

    checks.push({
      criteria: "Minimum Age Criteria (as of Dec 31)",
      required: ">= 17 Years Old",
      actual: `${studentAge} Years`,
      passed: ageEligible,
      remarks: ageEligible
        ? "Age eligibility fulfilled."
        : "Underage for medical admission.",
    });

    // Check 4: Document Verification
    const docsApproved = isProfileApproved(student);
    checks.push({
      criteria: "Mandatory Document Verification",
      required: "All required certificates verified",
      actual: `${student.documents.filter((d) => d.status === "approved").length}/${
        student.documents.length
      } Verified`,
      passed: docsApproved,
      remarks: docsApproved
        ? "All required documents verified."
        : "Pending or rejected certificates require resolution.",
    });

    const isFullyEligible = checks.every((c) => c.passed);

    return res.json({
      success: true,
      candidate: {
        name: student.user?.name,
        category: student.category,
        airRank: student.entranceExam?.airRank,
      },
      isFullyEligible,
      checks,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 6. PUBLIC PORTAL STATS
// GET /api/public/portal-stats
// Returns real counts directly from database with zero dummy data
// ==========================================
exports.getPublicPortalStats = async (req, res) => {
  try {
    const [
      totalStudents,
      totalColleges,
      totalUniversities,
      totalDegrees,
      totalStreams,
      totalSpecializations,
      totalCourses,
      totalApplications,
    ] = await Promise.all([
      User.countDocuments({ role: { $in: ["student", "user"] }, isDeleted: { $ne: true } }),
      College.countDocuments({ isDeleted: { $ne: true } }),
      University.countDocuments({ isDeleted: { $ne: true } }),
      Degree.countDocuments({ isDeleted: { $ne: true } }),
      Stream.countDocuments({ isDeleted: { $ne: true } }),
      Specialization.countDocuments({ isDeleted: { $ne: true } }),
      Course.countDocuments({ isDeleted: { $ne: true } }),
      Application.countDocuments({ isDeleted: { $ne: true } }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        totalStudents,
        totalColleges,
        totalUniversities,
        totalDegrees,
        totalStreams,
        totalSpecializations,
        totalCourses,
        totalApplications,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch public portal stats",
      error: error.message,
    });
  }
};



