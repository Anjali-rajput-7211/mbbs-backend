const bcrypt = require("bcrypt");
const { User, StudentProfile } = require("../models");

// ==========================================
// HELPER: CHECK SCORE BARRIER FOR AUTO-VERIFICATION
// ==========================================
const checkScoreBarrier = async (score) => {
  const parsedScore = score !== undefined && score !== "" ? Number(score) : 0;
  return {
    enabled: true,
    minScore: 500,
    satisfies: parsedScore >= 500,
    score: parsedScore,
  };
};

// ==========================================
// 1. GET ALL STUDENTS
// GET /getAllStudent
// Supports ?trashed=true / ?includeDeleted=true
// Enriched with NEET score, AIR rank, category & application number from StudentProfile
// ==========================================
exports.getAllStudents = async (req, res) => {
  try {
    const { trashed, includeDeleted } = req.query;

    const query = { role: { $in: ["student", "user"] } };

    if (trashed === "true") {
      // 1. Fetch only soft-deleted (trash) students
      query.isDeleted = true;
    } else if (includeDeleted === "true") {
      // 2. Fetch all students (active + trashed)
      // no isDeleted filter
    } else {
      // 3. Default: fetch only active, non-deleted students
      query.isDeleted = { $ne: true };
    }

    const students = await User.find(query)
      .select("-password -otp -otpexpiry")
      .sort({ createdAt: -1 });

    // 4. Fetch profiles for these students to enrich table/cards with full schema fields
    const userIds = students.map((s) => s._id);
    const profiles = await StudentProfile.find({ user: { $in: userIds } })
      .populate("preferredCourses", "name code degree");

    // Map profiles by user id string for quick lookup
    const profileMap = new Map();
    profiles.forEach((p) => {
      if (p.user) profileMap.set(p.user.toString(), p);
    });

    // 5. Combine User and StudentProfile attributes
    const enrichedStudents = students.map((s) => {
      const sObj = s.toObject();
      const prof = profileMap.get(s._id.toString());
      return {
        ...sObj,
        profileId: prof?._id || null,
        dob: prof?.dob || null,
        city: prof?.city || "",
        state: prof?.state || "",
        country: prof?.country || "India",
        academicDetails: prof?.academicDetails || {
          tenth: { board: "", percentage: null, passingYear: null },
          twelfth: { board: "", percentage: null, passingYear: null, stream: "" },
          graduation: { college: "", course: "", percentage: null, passingYear: null },
        },
        entranceExams: prof?.entranceExams || [],
        preferredLocations: prof?.preferredLocations || [],
        preferredCourses: prof?.preferredCourses || [],
        budget: prof?.budget || { min: 0, max: 0 },
        applicationNo: prof?.applicationNo || "",
        category: prof?.category || "General",
        neetRollNumber: prof?.entranceExams?.[0]?.rank ? String(prof.entranceExams[0].rank) : (prof?.entranceExam?.rollNumber || ""),
        neetScore: prof?.entranceExams?.[0]?.score ?? prof?.entranceExam?.score ?? "",
        neetAllIndiaRank: prof?.entranceExams?.[0]?.rank ?? prof?.entranceExam?.airRank ?? "",
        applicationStatus: prof?.applicationStatus || (s.isVerified ? "verified" : "under_review"),
        documents: prof?.documents || [],
      };
    });

    return res.status(200).json({
      success: true,
      count: enrichedStudents.length,
      data: enrichedStudents,
    });
  } catch (error) {
    console.error("Get all students error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch students",
      error: error.message,
    });
  }
};

// ==========================================
// 2. GET SINGLE STUDENT BY ID
// GET /getStudentById/:id
// ==========================================
exports.getStudentById = async (req, res) => {
  try {
    const { id } = req.params;
    const student = await User.findOne({
      _id: id,
      role: { $in: ["student", "user"] },
    }).select("-password -otp -otpexpiry");

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    // Also populate student profile with full schema details
    const profile = await StudentProfile.findOne({ user: student._id })
      .populate("preferredCourses", "name code");

    const studentData = {
      ...student.toObject(),
      profile: profile || null,
      profileId: profile?._id || null,
      dob: profile?.dob || null,
      city: profile?.city || "",
      state: profile?.state || "",
      country: profile?.country || "India",
      academicDetails: profile?.academicDetails || {
        tenth: { board: "", percentage: null, passingYear: null },
        twelfth: { board: "", percentage: null, passingYear: null, stream: "" },
        graduation: { college: "", course: "", percentage: null, passingYear: null },
      },
      entranceExams: profile?.entranceExams || [],
      preferredLocations: profile?.preferredLocations || [],
      preferredCourses: profile?.preferredCourses || [],
      budget: profile?.budget || { min: 0, max: 0 },
      applicationNo: profile?.applicationNo || "",
      category: profile?.category || "General",
      neetRollNumber: profile?.entranceExams?.[0]?.rank ? String(profile.entranceExams[0].rank) : (profile?.entranceExam?.rollNumber || ""),
      neetScore: profile?.entranceExams?.[0]?.score ?? profile?.entranceExam?.score ?? "",
      neetAllIndiaRank: profile?.entranceExams?.[0]?.rank ?? profile?.entranceExam?.airRank ?? "",
      applicationStatus: profile?.applicationStatus || (student.isVerified ? "verified" : "under_review"),
      documents: profile?.documents || [],
    };

    return res.status(200).json({
      success: true,
      data: studentData,
    });
  } catch (error) {
    console.error("Get student by ID error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch student details",
      error: error.message,
    });
  }
};

// ==========================================
// 3. ADD NEW STUDENT (CREATE)
// POST /addStudent
// ==========================================
exports.addStudent = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      gender,
      age,
      phone,
      category,
      neetRollNumber,
      neetScore,
      neetAllIndiaRank,
    } = req.body;

    // 1. Validate inputs
    if (!name || !email || !phone) {
      return res.status(400).json({
        success: false,
        message: "Name, email, and phone number are required.",
      });
    }

    const cleanEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: "A user with this email address already exists.",
      });
    }

    // 2. Hash password (default to 'Password@123' if left blank)
    const rawPassword = password && password.length >= 6 ? password : "Password@123";
    const hashedPassword = await bcrypt.hash(rawPassword, 10);

    // 3. Evaluate candidate score against auto-verification barrier set by SuperAdmin/Admin
    const barrierCheck = await checkScoreBarrier(neetScore);
    const isAutoVerified = barrierCheck.satisfies;

    // 4. Create user (mark isVerified = true if score satisfies barrier)
    const newStudent = new User({
      name: name.trim(),
      email: cleanEmail,
      password: hashedPassword,
      gender: (gender || "male").toLowerCase(),
      age: Number(age) || 19,
      phone: String(phone).trim(),
      role: "student",
      isVerified: isAutoVerified,
      status: "active",
      isDeleted: false,
      deletedAt: null,
    });

    await newStudent.save();

    // 5. Map category to standard enum
    let normalizedCategory = "General";
    const catUpper = String(category || "").toUpperCase();
    if (catUpper.includes("OBC")) normalizedCategory = "OBC-NCL";
    else if (catUpper === "SC") normalizedCategory = "SC";
    else if (catUpper === "ST") normalizedCategory = "ST";
    else if (catUpper === "EWS") normalizedCategory = "EWS";
    else if (catUpper === "PWD") normalizedCategory = "PwD";

    // 6. Create linked StudentProfile with full schema fields
    const appNo = `MCC-2026-${Math.floor(100000 + Math.random() * 900000)}`;
    const studentProfile = await StudentProfile.create({
      user: newStudent._id,
      applicationNo: appNo,
      dob: req.body.dob || null,
      gender: newStudent.gender,
      city: req.body.city ? String(req.body.city).trim() : "",
      state: req.body.state ? String(req.body.state).trim() : (req.body.domicileState || ""),
      country: req.body.country ? String(req.body.country).trim() : "India",
      academicDetails: {
        tenth: {
          board: req.body.academicDetails?.tenth?.board || "",
          percentage: req.body.academicDetails?.tenth?.percentage !== undefined ? Number(req.body.academicDetails.tenth.percentage) : null,
          passingYear: req.body.academicDetails?.tenth?.passingYear !== undefined ? Number(req.body.academicDetails.tenth.passingYear) : null,
        },
        twelfth: {
          board: req.body.academicDetails?.twelfth?.board || "",
          percentage: req.body.academicDetails?.twelfth?.percentage !== undefined ? Number(req.body.academicDetails.twelfth.percentage) : null,
          passingYear: req.body.academicDetails?.twelfth?.passingYear !== undefined ? Number(req.body.academicDetails.twelfth.passingYear) : null,
          stream: req.body.academicDetails?.twelfth?.stream || "PCB",
        },
        graduation: {
          college: req.body.academicDetails?.graduation?.college || "",
          course: req.body.academicDetails?.graduation?.course || "",
          percentage: req.body.academicDetails?.graduation?.percentage !== undefined ? Number(req.body.academicDetails.graduation.percentage) : null,
          passingYear: req.body.academicDetails?.graduation?.passingYear !== undefined ? Number(req.body.academicDetails.graduation.passingYear) : null,
        },
      },
      entranceExams: Array.isArray(req.body.entranceExams) && req.body.entranceExams.length > 0
        ? req.body.entranceExams
        : [
            {
              score: barrierCheck.score,
              percentile: req.body.percentile ? Number(req.body.percentile) : 99.2,
              rank: neetAllIndiaRank !== undefined && neetAllIndiaRank !== "" ? Number(neetAllIndiaRank) : 0,
              year: 2026,
            },
          ],
      preferredLocations: Array.isArray(req.body.preferredLocations)
        ? req.body.preferredLocations
        : req.body.domicileState ? [req.body.domicileState] : [],
      preferredCourses: Array.isArray(req.body.preferredCourses) ? req.body.preferredCourses : [],
      budget: {
        min: req.body.budget?.min !== undefined ? Number(req.body.budget.min) : 0,
        max: req.body.budget?.max !== undefined ? Number(req.body.budget.max) : 0,
      },
      category: normalizedCategory,
      entranceExam: {
        examName: "NEET UG 2026",
        rollNumber: neetRollNumber ? String(neetRollNumber).trim() : "",
        score: barrierCheck.score,
        airRank: neetAllIndiaRank !== undefined && neetAllIndiaRank !== "" ? Number(neetAllIndiaRank) : 0,
        qualified: true,
      },
      applicationStatus: isAutoVerified ? "verified" : "submitted",
      documents: [
        {
          id: "DOC-NEET-SCORECARD",
          title: "NEET UG Scorecard",
          documentType: "Scorecard",
          status: isAutoVerified ? "approved" : "pending",
          rejectionReason: isAutoVerified
            ? `Auto-verified: NEET score (${barrierCheck.score}) satisfies verification barrier threshold (≥ ${barrierCheck.minScore})`
            : "",
          verifiedAt: isAutoVerified ? new Date() : null,
        },
      ],
    });

    const responseData = {
      ...newStudent.toObject(),
      profileId: studentProfile._id,
      applicationNo: studentProfile.applicationNo,
      category: studentProfile.category,
      dob: studentProfile.dob,
      city: studentProfile.city,
      state: studentProfile.state,
      country: studentProfile.country,
      academicDetails: studentProfile.academicDetails,
      entranceExams: studentProfile.entranceExams,
      preferredLocations: studentProfile.preferredLocations,
      preferredCourses: studentProfile.preferredCourses,
      budget: studentProfile.budget,
      neetRollNumber: studentProfile.entranceExam?.rollNumber || "",
      neetScore: studentProfile.entranceExam?.score || 0,
      neetAllIndiaRank: studentProfile.entranceExam?.airRank || 0,
      applicationStatus: studentProfile.applicationStatus,
      isAutoVerified,
      barrierApplied: barrierCheck.minScore,
    };
    delete responseData.password;

    const successMsg = isAutoVerified
      ? `Student enrolled and AUTO-VERIFIED! NEET score (${barrierCheck.score}) meets the barrier threshold (≥ ${barrierCheck.minScore} marks).`
      : `Student candidate registered successfully (NEET score ${barrierCheck.score} is below verification barrier ${barrierCheck.minScore}; documents pending review).`;

    return res.status(201).json({
      success: true,
      message: successMsg,
      data: responseData,
    });
  } catch (error) {
    console.error("Add student error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to create student account",
      error: error.message,
    });
  }
};

// ==========================================
// 4. UPDATE STUDENT DETAILS (UPDATE)
// PUT /updateStudent/:id
// ==========================================
exports.updateStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      email,
      gender,
      age,
      phone,
      status,
      category,
      dob,
      city,
      state,
      country,
      academicDetails,
      entranceExams,
      preferredLocations,
      preferredCourses,
      budget,
      neetRollNumber,
      neetScore,
      neetAllIndiaRank,
      isVerified,
    } = req.body;

    const updateFields = {};
    if (name) updateFields.name = name.trim();
    if (email) updateFields.email = email.trim().toLowerCase();
    if (gender) updateFields.gender = gender.trim().toLowerCase();
    if (age !== undefined && age !== "") updateFields.age = Number(age);
    if (phone) updateFields.phone = String(phone).trim();
    if (status) updateFields.status = status;
    if (isVerified !== undefined) {
      updateFields.isVerified = Boolean(isVerified);
    } else if (neetScore !== undefined && neetScore !== "") {
      const barrierCheck = await checkScoreBarrier(neetScore);
      if (barrierCheck.satisfies) {
        updateFields.isVerified = true;
      }
    }

    const updatedStudent = await User.findByIdAndUpdate(id, updateFields, {
      new: true,
    }).select("-password -otp -otpexpiry");

    if (!updatedStudent) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    // Also update associated StudentProfile
    let profile = await StudentProfile.findOne({ user: id });
    if (!profile) {
      const appNo = `MCC-2026-${Math.floor(100000 + Math.random() * 900000)}`;
      profile = new StudentProfile({
        user: id,
        applicationNo: appNo,
        gender: updatedStudent.gender,
      });
    }

    if (dob !== undefined) profile.dob = dob;
    if (gender) profile.gender = gender.trim().toLowerCase();
    if (city !== undefined) profile.city = String(city).trim();
    if (state !== undefined) profile.state = String(state).trim();
    if (country !== undefined) profile.country = String(country).trim();

    if (academicDetails) {
      profile.academicDetails = {
        tenth: {
          board: academicDetails?.tenth?.board ?? profile.academicDetails?.tenth?.board ?? "",
          percentage: academicDetails?.tenth?.percentage !== undefined ? Number(academicDetails.tenth.percentage) : profile.academicDetails?.tenth?.percentage ?? null,
          passingYear: academicDetails?.tenth?.passingYear !== undefined ? Number(academicDetails.tenth.passingYear) : profile.academicDetails?.tenth?.passingYear ?? null,
        },
        twelfth: {
          board: academicDetails?.twelfth?.board ?? profile.academicDetails?.twelfth?.board ?? "",
          percentage: academicDetails?.twelfth?.percentage !== undefined ? Number(academicDetails.twelfth.percentage) : profile.academicDetails?.twelfth?.percentage ?? null,
          passingYear: academicDetails?.twelfth?.passingYear !== undefined ? Number(academicDetails.twelfth.passingYear) : profile.academicDetails?.twelfth?.passingYear ?? null,
          stream: academicDetails?.twelfth?.stream ?? profile.academicDetails?.twelfth?.stream ?? "PCB",
        },
        graduation: {
          college: academicDetails?.graduation?.college ?? profile.academicDetails?.graduation?.college ?? "",
          course: academicDetails?.graduation?.course ?? profile.academicDetails?.graduation?.course ?? "",
          percentage: academicDetails?.graduation?.percentage !== undefined ? Number(academicDetails.graduation.percentage) : profile.academicDetails?.graduation?.percentage ?? null,
          passingYear: academicDetails?.graduation?.passingYear !== undefined ? Number(academicDetails.graduation.passingYear) : profile.academicDetails?.graduation?.passingYear ?? null,
        },
      };
    }

    if (Array.isArray(entranceExams)) {
      profile.entranceExams = entranceExams;
    }

    if (Array.isArray(preferredLocations)) {
      profile.preferredLocations = preferredLocations;
    }

    if (Array.isArray(preferredCourses)) {
      profile.preferredCourses = preferredCourses;
    }

    if (budget) {
      profile.budget = {
        min: budget.min !== undefined ? Number(budget.min) : profile.budget?.min || 0,
        max: budget.max !== undefined ? Number(budget.max) : profile.budget?.max || 0,
      };
    }

    if (category) {
      let normalizedCategory = "General";
      const catUpper = String(category).toUpperCase();
      if (catUpper.includes("OBC")) normalizedCategory = "OBC-NCL";
      else if (catUpper === "SC") normalizedCategory = "SC";
      else if (catUpper === "ST") normalizedCategory = "ST";
      else if (catUpper === "EWS") normalizedCategory = "EWS";
      else if (catUpper === "PWD") normalizedCategory = "PwD";
      profile.category = normalizedCategory;
    }

    if (!profile.entranceExam) {
      profile.entranceExam = { examName: "NEET UG 2026", rollNumber: "", score: 0, airRank: 0, qualified: true };
    }

    if (neetRollNumber !== undefined) {
      profile.entranceExam.rollNumber = String(neetRollNumber).trim();
    }
    if (neetScore !== undefined && neetScore !== "") {
      profile.entranceExam.score = Number(neetScore);
    }
    if (neetAllIndiaRank !== undefined && neetAllIndiaRank !== "") {
      profile.entranceExam.airRank = Number(neetAllIndiaRank);
    }

    if (updatedStudent.isVerified) {
      profile.applicationStatus = "verified";
    } else if (isVerified === false) {
      profile.applicationStatus = "submitted";
    }

    await profile.save();

    const responseData = {
      ...updatedStudent.toObject(),
      profileId: profile._id,
      applicationNo: profile.applicationNo,
      category: profile.category,
      dob: profile.dob,
      city: profile.city,
      state: profile.state,
      country: profile.country,
      academicDetails: profile.academicDetails,
      entranceExams: profile.entranceExams,
      preferredLocations: profile.preferredLocations,
      preferredCourses: profile.preferredCourses,
      budget: profile.budget,
      neetRollNumber: profile.entranceExam?.rollNumber || "",
      neetScore: profile.entranceExam?.score ?? "",
      neetAllIndiaRank: profile.entranceExam?.airRank ?? "",
      applicationStatus: profile.applicationStatus,
    };

    return res.status(200).json({
      success: true,
      message: "Student credentials and profile updated successfully",
      data: responseData,
    });
  } catch (error) {
    console.error("Update student error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update student",
      error: error.message,
    });
  }
};

// ==========================================
// 5. DELETE STUDENT (SOFT DELETE BY DEFAULT, HARD DELETE IF ?hard=true)
// DELETE /deleteStudent/:id
// ==========================================
exports.deleteStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const isHard = req.query.hard === "true";

    if (isHard) {
      // 1. Permanent Hard Delete
      const deletedStudent = await User.findByIdAndDelete(id);
      if (!deletedStudent) {
        return res.status(404).json({
          success: false,
          message: "Student not found",
        });
      }

      // Also clean up student profile
      await StudentProfile.deleteMany({ user: id });

      return res.status(200).json({
        success: true,
        message: "Student permanently deleted successfully",
      });
    }

    // 2. Soft Delete (Move to Trash)
    const softDeletedStudent = await User.findByIdAndUpdate(
      id,
      { isDeleted: true, deletedAt: new Date() },
      { returnDocument: "after", new: true }
    ).select("-password -otp -otpexpiry");

    if (!softDeletedStudent) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Student moved to trash (soft deleted) successfully",
      data: softDeletedStudent,
    });
  } catch (error) {
    console.error("Delete student error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete student",
      error: error.message,
    });
  }
};

// ==========================================
// 6. PERMANENT / HARD DELETE STUDENT
// DELETE /hardDeleteStudent/:id
// ==========================================
exports.hardDeleteStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const deletedStudent = await User.findByIdAndDelete(id);

    if (!deletedStudent) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    // Remove student profile
    await StudentProfile.deleteMany({ user: id });

    return res.status(200).json({
      success: true,
      message: "Student permanently removed from database",
    });
  } catch (error) {
    console.error("Hard delete student error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to permanently delete student",
      error: error.message,
    });
  }
};

// ==========================================
// 7. RESTORE SOFT DELETED STUDENT
// PATCH or PUT /restoreStudent/:id
// ==========================================
exports.restoreStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const restoredStudent = await User.findByIdAndUpdate(
      id,
      { isDeleted: false, deletedAt: null },
      { returnDocument: "after", new: true }
    ).select("-password -otp -otpexpiry");

    if (!restoredStudent) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Student restored successfully from trash",
      data: restoredStudent,
    });
  } catch (error) {
    console.error("Restore student error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to restore student",
      error: error.message,
    });
  }
};

// ==========================================
// 10. GET LOGGED-IN STUDENT PROFILE
// GET /getMyProfile
// Returns real student details + student profile directly from DB
// ==========================================
exports.getMyProfile = async (req, res) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const student = await User.findById(userId).select("-password -otp -otpexpiry");
    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student account not found",
      });
    }

    const profile = await StudentProfile.findOne({ user: userId });

    return res.status(200).json({
      success: true,
      message: "Student profile fetched successfully from database",
      data: {
        ...student.toObject(),
        profile: profile || null,
        neetScore: profile?.entranceExam?.score || 0,
        neetPercentile: profile?.entranceExam?.percentile || 0,
        neetAirRank: profile?.entranceExam?.airRank || 0,
        applicationNo: profile?.applicationNo || "",
        applicationStatus: profile?.applicationStatus || "pending",
        isVerified: student.isVerified || profile?.applicationStatus === "verified",
        category: profile?.category || "General",
        choices: profile?.choices || [],
        documents: profile?.documents || [],
      },
    });
  } catch (error) {
    console.error("Get my profile error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch student profile",
      error: error.message,
    });
  }
};

// ==========================================
// 9. UPDATE LOGGED-IN CANDIDATE'S OWN PROFILE
// PUT /updateMyProfile
// Allows editing personal info only (name, phone, gender, dob, city, state, country)
// Strictly forbids editing role, permissions, status, or isVerified
// ==========================================
exports.updateMyProfile = async (req, res) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const { name, phone, gender, dob, city, state, country } = req.body;

    // 1. Prepare allowed user update fields
    const userUpdate = {};
    if (name && name.trim()) userUpdate.name = name.trim();
    if (phone !== undefined) userUpdate.phone = String(phone).trim();
    if (gender && ["male", "female", "other"].includes(gender.toLowerCase())) {
      userUpdate.gender = gender.toLowerCase();
    }

    // 2. Update User model
    const updatedUser = await User.findByIdAndUpdate(userId, userUpdate, {
      new: true,
    }).select("-password -otp -otpexpiry");

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: "Candidate account not found",
      });
    }

    // 3. Update associated StudentProfile (city, state, country, dob, gender)
    let profile = await StudentProfile.findOne({ user: userId });
    if (!profile) {
      profile = new StudentProfile({
        user: userId,
        gender: updatedUser.gender || "male",
      });
    }

    if (dob !== undefined) profile.dob = dob ? new Date(dob) : null;
    if (gender) profile.gender = updatedUser.gender;
    if (city !== undefined) profile.city = String(city).trim();
    if (state !== undefined) profile.state = String(state).trim();
    if (country !== undefined) profile.country = String(country).trim();

    await profile.save();

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: {
        ...updatedUser.toObject(),
        profile,
      },
    });
  } catch (error) {
    console.error("Update my profile error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update profile",
      error: error.message,
    });
  }
};

// ==========================================
// 10. CHANGE LOGGED-IN CANDIDATE'S PASSWORD
// PUT /changeMyPassword
// Requires current password verification and a minimum 6-character new password
// ==========================================
exports.changeMyPassword = async (req, res) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required",
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters long",
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User account not found",
      });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Current password does not match",
      });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password changed successfully",
    });
  } catch (error) {
    console.error("Change password error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to change password",
      error: error.message,
    });
  }
};




