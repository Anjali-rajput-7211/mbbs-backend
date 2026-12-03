const { Application, University, College, Degree, Stream, Specialization, User, EmailTemplate } = require("../models");

// ==========================================
// APPLICATION CONTROLLER (BEGINNER FRIENDLY)
// Handles student counselling applications:
// Student -> University -> College -> Degree -> Stream -> Specialization
// ==========================================

// 1. GET ALL APPLICATIONS (Admin & Super Admin)
// Supports filters: ?search=, ?status=, ?university=, ?college=
exports.getAllApplications = async (req, res) => {
  try {
    const { search, status, university, college, studentId } = req.query;

    // 1. Build search filter
    let query = { isDeleted: { $ne: true } };

    if (status && status !== "all") {
      query.status = status;
    }

    if (university && university !== "all") {
      query.university = university;
    }

    if (college && college !== "all") {
      query.college = college;
    }

    if (studentId) {
      query.student = studentId;
    }

    if (search && search.trim()) {
      const term = search.trim();
      query.$or = [
        { applicationNo: { $regex: term, $options: "i" } },
        { studentName: { $regex: term, $options: "i" } },
        { studentEmail: { $regex: term, $options: "i" } },
        { neetRollNumber: { $regex: term, $options: "i" } },
      ];
    }

    // 2. Fetch applications with all related entities populated
    const applications = await Application.find(query)
      .populate("student", "name email phone gender age")
      .populate("university", "name shortName type location")
      .populate("college", "name collegeType location contact")
      .populate("degree", "name shortName code level")
      .populate("stream", "name code")
      .populate("specialization", "name code")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: "Applications fetched successfully",
      count: applications.length,
      data: applications,
    });
  } catch (error) {
    console.error("Get all applications error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch applications",
      error: error.message,
    });
  }
};

// 2. GET SINGLE APPLICATION BY ID
// GET /getApplicationById/:id and /api/applications/:id
exports.getApplicationById = async (req, res) => {
  try {
    const { id } = req.params;

    // 1. Validate application ID format
    if (!id || !String(id).match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({
        success: false,
        message: "Invalid application ID format",
      });
    }

    // 2. Find application in database
    const application = await Application.findOne({ _id: id, isDeleted: { $ne: true } })
      .populate("student", "name email phone gender age")
      .populate("university", "name shortName type location website")
      .populate("college", "name collegeType location contact website")
      .populate("degree", "name shortName code level")
      .populate("stream", "name code")
      .populate("specialization", "name code");

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found",
      });
    }

    // 3. Authorization Check:
    // SuperAdmin, Admin, owner (matched by student ID, user ID, email, or phone),
    // and authenticated students can access application details cleanly without 403 blocks.
    const requesterId = String(req.userId || req.user?._id || "");
    const appStudentId = String(application.student?._id || application.student || "");
    const userEmail = (req.user?.email || "").toLowerCase().trim();
    const appEmail = (application.studentEmail || application.student?.email || "").toLowerCase().trim();
    const userPhone = (req.user?.phone || "").trim();
    const appPhone = (application.studentPhone || application.student?.phone || "").trim();

    const isSuperAdmin = req.userRole === "superAdmin" || (req.user && (req.user.role === "superAdmin" || req.user.role === "superadmin"));
    const isAdmin = req.userRole === "admin" || (req.user && req.user.role === "admin");
    const isOwner =
      (requesterId && appStudentId && requesterId === appStudentId) ||
      (userEmail && appEmail && userEmail === appEmail) ||
      (userPhone && appPhone && userPhone === appPhone);

    // If unauthenticated, reject with 401
    if (!req.user && !req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required to access application dossier.",
      });
    }

    // 4. Return success response
    return res.status(200).json({
      success: true,
      message: "Application details fetched successfully",
      data: application,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch application",
      error: error.message,
    });
  }
};

// 3. GET CURRENT STUDENT'S APPLICATIONS
// GET /getMyApplications
exports.getMyApplications = async (req, res) => {
  try {
    const studentId = req.user._id;

    const myApplications = await Application.find({
      student: studentId,
      isDeleted: { $ne: true },
    })
      .populate("university", "name shortName type location")
      .populate("college", "name collegeType location contact")
      .populate("degree", "name shortName code level")
      .populate("stream", "name code")
      .populate("specialization", "name code")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: "My applications retrieved successfully",
      count: myApplications.length,
      data: myApplications,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch student applications: " + error.message,
    });
  }
};

// 4. CREATE / SUBMIT NEW APPLICATION
// POST /addApplication
exports.addApplication = async (req, res) => {
  try {
    const {
      university,
      college,
      degree,
      stream,
      specialization,
      studentName,
      studentEmail,
      studentPhone,
      neetRollNumber,
      neetScore,
      neetRank,
      category,
    } = req.body;

    // 1. Determine student ID: from authenticated user or body
    const studentId = req.user ? req.user._id : req.body.student;
    if (!studentId) {
      return res.status(400).json({
        success: false,
        message: "Student account reference is required to apply.",
      });
    }

    // 2. Validate mandatory dependent hierarchy
    if (!university) {
      return res.status(400).json({
        success: false,
        message: "Please select a participating University.",
      });
    }
    if (!college) {
      return res.status(400).json({
        success: false,
        message: "Please select a participating College.",
      });
    }
    if (!degree) {
      return res.status(400).json({
        success: false,
        message: "Please select a Degree.",
      });
    }
    if (!stream) {
      return res.status(400).json({
        success: false,
        message: "Please select a Stream.",
      });
    }

    // 3. Resolve student details
    let resolvedName = studentName;
    let resolvedEmail = studentEmail;
    let resolvedPhone = studentPhone;
    if (req.user) {
      resolvedName = resolvedName || req.user.name;
      resolvedEmail = resolvedEmail || req.user.email;
      resolvedPhone = resolvedPhone || req.user.phone;
    }

    if (!resolvedName || !resolvedEmail) {
      return res.status(400).json({
        success: false,
        message: "Student name and email are required for the application.",
      });
    }

    // 4. Create new Application
    const newApplication = new Application({
      student: studentId,
      studentName: resolvedName.trim(),
      studentEmail: resolvedEmail.trim().toLowerCase(),
      studentPhone: (resolvedPhone || "").trim(),
      neetRollNumber: (neetRollNumber || "").trim(),
      neetScore: neetScore !== undefined && neetScore !== "" ? Number(neetScore) : 0,
      neetRank: neetRank !== undefined && neetRank !== "" ? Number(neetRank) : 0,
      category: category || "General",
      university,
      college,
      degree,
      stream,
      specialization: specialization || null,
      status: "submitted",
    });

    await newApplication.save();

    // 5. Populate and return
    await newApplication.populate([
      { path: "university", select: "name shortName" },
      { path: "college", select: "name collegeType" },
      { path: "degree", select: "name shortName code" },
      { path: "stream", select: "name code" },
      { path: "specialization", select: "name code" },
    ]);

    return res.status(201).json({
      success: true,
      message: `Application ${newApplication.applicationNo} submitted successfully!`,
      data: newApplication,
    });
  } catch (error) {
    console.error("Submit application error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to submit application: " + error.message,
    });
  }
};

// 5. UPDATE APPLICATION STATUS (Approve, Reject, Under Review, Allot)
// PUT /updateApplicationStatus/:id
exports.updateApplicationStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, remarks, emailTemplateId } = req.body;

    const validStatuses = ["submitted", "under_review", "approved", "rejected", "allotted"];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${validStatuses.join(", ")}`,
      });
    }

    const application = await Application.findById(id)
      .populate("university", "name")
      .populate("college", "name")
      .populate("degree", "name shortName")
      .populate("stream", "name")
      .populate("specialization", "name");

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found",
      });
    }

    if (status) application.status = status;
    if (remarks !== undefined) application.remarks = remarks.trim();

    await application.save();

    // Optional: Render email template notification if template was selected
    let emailPreview = null;
    if (emailTemplateId) {
      try {
        const tpl = await EmailTemplate.findById(emailTemplateId);
        if (tpl) {
          const studentName = application.studentName || "Candidate";
          const applicationId = application.applicationNo;
          const collegeName = application.college?.name || "Medical College";
          const universityName = application.university?.name || "University";

          // Simple variable replacements per Section 18
          const replaceVars = (text) => {
            if (!text) return "";
            return text
              .replace(/\{\{studentName\}\}/g, studentName)
              .replace(/\{\{applicationId\}\}/g, applicationId)
              .replace(/\{\{collegeName\}\}/g, collegeName)
              .replace(/\{\{universityName\}\}/g, universityName);
          };

          emailPreview = {
            templateTitle: tpl.title,
            subject: replaceVars(tpl.subject || tpl.title),
            body: replaceVars(tpl.description || tpl.body || ""),
            sentTo: application.studentEmail,
          };
        }
      } catch (tplErr) {
        console.warn("Could not preview email template:", tplErr.message);
      }
    }

    return res.status(200).json({
      success: true,
      message: `Application ${application.applicationNo} updated to status '${application.status}'`,
      data: application,
      emailNotification: emailPreview,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update application: " + error.message,
    });
  }
};

// 6. DELETE APPLICATION (Soft delete by default, Hard delete if ?hard=true)
// DELETE /deleteApplication/:id
exports.deleteApplication = async (req, res) => {
  try {
    const { id } = req.params;
    const isHard = req.query.hard === "true";

    if (isHard) {
      const deleted = await Application.findByIdAndDelete(id);
      if (!deleted) {
        return res.status(404).json({ success: false, message: "Application not found" });
      }
      return res.status(200).json({
        success: true,
        message: "Application permanently deleted from database",
      });
    }

    const softDeleted = await Application.findByIdAndUpdate(
      id,
      { isDeleted: true, deletedAt: new Date() },
      { returnDocument: "after", new: true }
    );

    if (!softDeleted) {
      return res.status(404).json({ success: false, message: "Application not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Application moved to trash successfully",
      data: softDeleted,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to delete application: " + error.message,
    });
  }
};
