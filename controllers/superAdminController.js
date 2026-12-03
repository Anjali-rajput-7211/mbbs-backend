const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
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
const PERMISSIONS = require("../permissions");

const JWT_SECRET = process.env.JWT_SECRET || "my-securaty";

// ==========================================
// 0. CREATE / BOOTSTRAP SUPER ADMIN ACCOUNT
// POST /api/superadmin/create-superadmin
// ==========================================
exports.createSuperAdmin = async (req, res) => {
  try {
    const { name, email, password, phone, gender = "other", age = 30 } = req.body;

    // 1. Validate inputs
    if (!name || !email || !password || !phone) {
      return res.status(400).json({
        success: false,
        message: "All fields are required: name, email, password, phone",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters long",
      });
    }

    const cleanEmail = email.toLowerCase().trim();
    let user = await User.findOne({ email: cleanEmail });

    const hashedPassword = await bcrypt.hash(password, 10);
    const allPermissions = PERMISSIONS.map((p) => p.id);

    // 2. Update existing or create new SuperAdmin user
    if (user) {
      user.name = name.trim();
      user.password = hashedPassword;
      user.gender = (gender || "other").toLowerCase();
      user.age = Number(age) || 30;
      user.phone = String(phone).trim();
      user.role = "superAdmin";
      user.isVerified = true;
      user.status = "active";
      user.permissions = allPermissions;
      await user.save();
    } else {
      user = new User({
        name: name.trim(),
        email: cleanEmail,
        password: hashedPassword,
        gender: (gender || "other").toLowerCase(),
        age: Number(age) || 30,
        phone: String(phone).trim(),
        role: "superAdmin",
        isVerified: true,
        status: "active",
        permissions: allPermissions,
      });
      await user.save();
    }

    // 3. Generate JWT Token
    const token = jwt.sign(
      {
        id: user._id,
        email: user.email,
        role: "superAdmin",
      },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    const userResponse = user.toObject();
    delete userResponse.password;

    return res.status(201).json({
      success: true,
      message: "SuperAdmin account created/updated successfully.",
      token,
      data: userResponse,
    });
  } catch (error) {
    console.error("Create SuperAdmin error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to create superadmin account",
      error: error.message,
    });
  }
};

// ==========================================
// 1. SUPER ADMIN DASHBOARD STATS
// GET /api/superadmin/dashboard
// ==========================================
exports.getDashboardStats = async (req, res) => {
  try {
    const [
      totalStudents,
      totalAdmins,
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
      User.countDocuments({ role: "admin", isDeleted: { $ne: true } }),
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
        totalAdmins,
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
    console.error("Super Admin dashboard error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch super admin dashboard stats",
      error: error.message,
    });
  }
};

// ==========================================
// 2. GET ALL ADMIN ACCOUNTS
// GET /api/superadmin/admins
// ==========================================
exports.getAdmins = async (req, res) => {
  try {
    const { search, status, role, page, limit } = req.query;

    // 1. Filter by administrative roles (admin or superAdmin)
    let query = { role: { $in: ["admin", "superAdmin"] } };

    if (role && role !== "all") {
      query.role = role;
    }

    if (status && status !== "all") {
      query.status = status;
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { phone: { $regex: search, $options: "i" } },
      ];
    }

    // 2. Fetch admins sorted newest first with populated creator details
    let adminQuery = User.find(query)
      .select("-password -otp -otpexpiry")
      .populate("createdBy", "name email role")
      .sort({ createdAt: -1 });

    if (limit) {
      const pageNum = Number(page) || 1;
      const limitNum = Number(limit);
      const skip = (pageNum - 1) * limitNum;
      adminQuery = adminQuery.skip(skip).limit(limitNum);
    }

    const admins = await adminQuery;
    const total = await User.countDocuments(query);

    // 3. Return standard JSON response
    return res.status(200).json({
      success: true,
      message: "Admin accounts fetched successfully",
      count: admins.length,
      total,
      data: admins,
    });
  } catch (error) {
    console.error("Get all admins error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch admin accounts",
      error: error.message,
    });
  }
};

// ==========================================
// 3. CREATE NEW ADMIN ACCOUNT
// POST /api/superadmin/admins
// ==========================================
exports.createAdmin = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      phone,
      permissions,
      status = "active",
      gender = "other",
      age = 30,
    } = req.body;

    if (!name || !email || !password || !phone) {
      return res.status(400).json({
        success: false,
        message: "Name, email, password, and phone number are required.",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters long.",
      });
    }

    const cleanEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: cleanEmail });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const targetRole =
      req.body.role === "superAdmin" ? "superAdmin" : req.body.role || "admin";

    // SuperAdmin-restricted permissions (Governance & Role Management)
    const SUPERADMIN_RESTRICTED_PERMS = [
      "view_roles",
      "create_roles",
      "edit_roles",
      "delete_roles",
      "manage_roles",
    ];

    let assignedPermissions = [];
    if (Array.isArray(permissions) && permissions.length > 0) {
      if (permissions.includes("*")) {
        // '*' grants all operational permissions (excluding superadmin)
        const operationalPerms = PERMISSIONS.filter((p) => p.category !== "Role").map((p) => p.id);
        assignedPermissions = Array.from(new Set(["*", ...operationalPerms]));
      } else {
        assignedPermissions = permissions;
      }
    } else if (targetRole === "superAdmin") {
      assignedPermissions = PERMISSIONS.map((p) => p.id);
    }

    // Admins can NEVER receive superadmin permissions
    if (targetRole !== "superAdmin") {
      assignedPermissions = assignedPermissions.filter((p) => !SUPERADMIN_RESTRICTED_PERMS.includes(p));
    }

    const newAdmin = new User({
      name: name.trim(),
      email: cleanEmail,
      password: hashedPassword,
      phone: String(phone).trim(),
      gender: gender.toLowerCase(),
      age: Number(age) || 30,
      role: targetRole,
      status,
      permissions: assignedPermissions,
      isVerified: true,
      createdBy: req.user._id,
    });

    await newAdmin.save();

    await logActivity(
      req,
      targetRole === "superAdmin"
        ? "Create Super Admin Account"
        : "Create Admin Account",
      "Admin Management",
      `Super Admin created ${targetRole} account for ${cleanEmail} with ${newAdmin.permissions.length} permissions`
    );

    const adminResponse = newAdmin.toObject();
    delete adminResponse.password;

    return res.status(201).json({
      success: true,
      message: "Admin account created successfully.",
      data: adminResponse,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to create admin account",
      error: error.message,
    });
  }
};

// ==========================================
// 4. GET SINGLE ADMIN BY ID (VIEW DETAILS)
// GET /api/superadmin/admins/:id
// ==========================================
exports.getAdminById = async (req, res) => {
  try {
    const { id } = req.params;

    // 1. Fetch admin details excluding sensitive credentials
    const admin = await User.findOne({
      _id: id,
      role: { $in: ["admin", "superAdmin"] },
    })
      .select("-password -otp -otpexpiry")
      .populate("createdBy", "name email role");

    if (!admin) {
      return res.status(404).json({
        success: false,
        message: "Admin account not found",
      });
    }

    // 3. Return standard JSON response
    return res.status(200).json({
      success: true,
      message: "Admin details retrieved successfully",
      data: admin,
      activityLogs: [],
    });
  } catch (error) {
    console.error("Get admin by ID error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch admin details",
      error: error.message,
    });
  }
};

// ==========================================
// 5. UPDATE ADMIN DETAILS & PERMISSIONS
// PUT /api/superadmin/admins/:id
// ==========================================
exports.updateAdmin = async (req, res) => {
  try {
    const { name, email, phone, permissions, status, gender, age, role } = req.body;

    // 1. Prepare updated fields
    const updateFields = {};
    if (name) updateFields.name = name.trim();
    if (email) updateFields.email = email.trim().toLowerCase();
    if (phone) updateFields.phone = String(phone).trim();
    if (status) updateFields.status = status;
    if (gender) updateFields.gender = gender.toLowerCase();
    if (age !== undefined && age !== "") updateFields.age = Number(age);
    if (role && ["admin", "superAdmin"].includes(role)) updateFields.role = role;
    if (Array.isArray(permissions)) {
      const SUPERADMIN_RESTRICTED_PERMS = [
        "view_roles",
        "create_roles",
        "edit_roles",
        "delete_roles",
        "manage_roles",
      ];

      let cleanPerms = permissions;
      if (permissions.includes("*")) {
        const operationalPerms = PERMISSIONS.filter((p) => p.category !== "Role").map((p) => p.id);
        cleanPerms = Array.from(new Set(["*", ...operationalPerms]));
      }

      // If the target role is not superAdmin, strip superadmin permissions
      const effectiveRole = updateFields.role || "admin";
      if (effectiveRole !== "superAdmin") {
        cleanPerms = cleanPerms.filter((p) => !SUPERADMIN_RESTRICTED_PERMS.includes(p));
      }
      updateFields.permissions = cleanPerms;
    }

    // 2. Update admin in database
    const updated = await User.findOneAndUpdate(
      { _id: req.params.id, role: { $in: ["admin", "superAdmin"] } },
      updateFields,
      { returnDocument: "after", new: true }
    )
      .select("-password -otp -otpexpiry")
      .populate("createdBy", "name email role");

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Admin account not found",
      });
    }

    // 3. Log audit event
    await logActivity(
      req,
      "Update Admin Account",
      "Admin Management",
      `Super Admin updated account details for ${updated.email}`
    );

    // 4. Return standard JSON response
    return res.status(200).json({
      success: true,
      message: "Admin details updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("Update admin error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update admin account",
      error: error.message,
    });
  }
};

// ==========================================
// 6. TOGGLE ADMIN STATUS (ACTIVE / INACTIVE)
// PATCH /api/superadmin/admins/:id/status
// ==========================================
exports.updateAdminStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!status || !["active", "inactive"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Valid status ('active' or 'inactive') required.",
      });
    }

    const updated = await User.findOneAndUpdate(
      { _id: req.params.id, role: "admin" },
      { status },
      { returnDocument: "after", new: true }
    ).select("-password");

    if (!updated) {
      return res.status(404).json({ success: false, message: "Admin not found." });
    }

    await logActivity(
      req,
      "Admin Status Change",
      "Admin Management",
      `Super Admin changed status of admin ${updated.email} to ${status}`
    );

    return res.json({
      success: true,
      message: `Admin account has been ${status === "active" ? "activated" : "deactivated"
        } successfully.`,
      data: updated,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 8. DELETE ADMIN ACCOUNT
// DELETE /api/superadmin/admins/:id
// ==========================================
exports.deleteAdmin = async (req, res) => {
  try {
    const { id } = req.params;

    // 1. Prevent Super Admin from deleting their own active session
    if (id === req.user._id?.toString()) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own administrative session account.",
      });
    }

    // 2. Find and delete admin officer
    const deletedAdmin = await User.findOneAndDelete({
      _id: id,
      role: { $in: ["admin", "superAdmin"] },
    });

    if (!deletedAdmin) {
      return res.status(404).json({
        success: false,
        message: "Admin account not found or cannot be removed.",
      });
    }

    // 3. Log audit event
    await logActivity(
      req,
      "Delete Admin Account",
      "Admin Management",
      `Super Admin deleted admin officer account ${deletedAdmin.email}`
    );

    // 4. Return standard JSON response
    return res.status(200).json({
      success: true,
      message: `Admin account for ${deletedAdmin.name} (${deletedAdmin.email}) deleted successfully.`,
      data: { id: deletedAdmin._id },
    });
  } catch (error) {
    console.error("Delete admin error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete admin account",
      error: error.message,
    });
  }
};

// ==========================================
// 9. GET ALL CANDIDATE PROFILES (SUPER ADMIN)
// GET /api/superadmin/students
// ==========================================
exports.getSuperAdminStudents = async (req, res) => {
  try {
    const { search, status, category, page = 1, limit = 10 } = req.query;

    const query = {};
    if (status && status !== "all") {
      query.applicationStatus = status;
    }
    if (category && category !== "all") {
      query.category = category;
    }

    const skip = (Number(page) - 1) * Number(limit);

    if (search) {
      const matchedUsers = await User.find({
        $or: [
          { name: { $regex: search, $options: "i" } },
          { email: { $regex: search, $options: "i" } },
          { phone: { $regex: search, $options: "i" } },
        ],
      }).select("_id");

      const userIds = matchedUsers.map((u) => u._id);
      query.$or = [
        { user: { $in: userIds } },
        { applicationNo: { $regex: search, $options: "i" } },
        { "entranceExam.rollNumber": { $regex: search, $options: "i" } },
      ];
    }

    const total = await StudentProfile.countDocuments(query);
    const profiles = await StudentProfile.find(query)
      .populate("user", "name email phone gender")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));

    return res.json({
      success: true,
      total,
      page: Number(page),
      totalPages: Math.ceil(total / Number(limit)) || 1,
      data: profiles,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 9. GET SYSTEM REPORTS & ANALYTICS
// GET /api/superadmin/reports
// ==========================================
exports.getReports = async (req, res) => {
  try {
    const [categoryCounts, statusCounts, collegeTypes, genderCounts] =
      await Promise.all([
        StudentProfile.aggregate([
          { $group: { _id: "$category", count: { $sum: 1 } } },
        ]),
        StudentProfile.aggregate([
          { $group: { _id: "$applicationStatus", count: { $sum: 1 } } },
        ]),
        College.aggregate([
          { $group: { _id: "$collegeType", count: { $sum: 1 } } },
        ]),
        User.aggregate([
          { $match: { role: { $in: ["student", "user"] } } },
          { $group: { _id: "$gender", count: { $sum: 1 } } },
        ]),
      ]);

    return res.json({
      success: true,
      reports: {
        categoryCounts,
        statusCounts,
        collegeTypes,
        genderCounts,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};



// ==========================================
// 13. GET ALL SYSTEM USERS (STUDENTS & STAFF)
// GET /api/superadmin/users
// ==========================================
exports.getAllUsers = async (req, res) => {
  try {
    const { search, role, status } = req.query;
    let query = { isDeleted: { $ne: true } };

    if (role && role !== "all") {
      query.role = role;
    }
    if (status && status !== "all") {
      query.status = status;
    }
    if (search && search.trim()) {
      const term = search.trim();
      query.$or = [
        { name: { $regex: term, $options: "i" } },
        { email: { $regex: term, $options: "i" } },
        { phone: { $regex: term, $options: "i" } },
      ];
    }

    const users = await User.find(query)
      .select("-password -otp -otpexpiry")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: "Users fetched successfully",
      count: users.length,
      data: users,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch users: " + error.message,
    });
  }
};

// ==========================================
// 14. ASSIGN ROLE TO USER
// POST /api/superadmin/assign-role
// ==========================================
exports.assignUserRole = async (req, res) => {
  try {
    const { userId, role, permissions } = req.body;

    if (!userId || !role) {
      return res.status(400).json({
        success: false,
        message: "User ID and Role name are required",
      });
    }

    const foundUser = await User.findById(userId);
    if (!foundUser) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    foundUser.role = role.trim();

    if (Array.isArray(permissions) && permissions.length > 0) {
      foundUser.permissions = permissions;
    } else {
      const Role = require("../models/Role");
      const foundRole = await Role.findOne({
        name: new RegExp(`^${role.trim()}$`, "i"),
        isDeleted: { $ne: true },
      });
      if (foundRole && Array.isArray(foundRole.permissions)) {
        let rolePerms = foundRole.permissions;
        if (foundUser.role !== "superAdmin") {
          const SUPERADMIN_RESTRICTED_PERMS = [
            "view_roles",
            "create_roles",
            "edit_roles",
            "delete_roles",
            "manage_roles",
          ];
          rolePerms = rolePerms.filter((p) => !SUPERADMIN_RESTRICTED_PERMS.includes(p));
        }
        foundUser.permissions = rolePerms;
      }
    }

    await foundUser.save();

    await logActivity(
      req,
      "Assign Role",
      "Role Management",
      `Assigned role '${role}' to ${foundUser.email}`
    );

    return res.status(200).json({
      success: true,
      message: `Role '${role}' assigned successfully to ${foundUser.name}!`,
      data: {
        id: foundUser._id,
        name: foundUser.name,
        email: foundUser.email,
        role: foundUser.role,
        permissions: foundUser.permissions,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to assign role: " + error.message,
    });
  }
};

// ==========================================
// 15. GET ALL APPLICATIONS (SUPER ADMIN)
// GET /api/superadmin/applications
// ==========================================
exports.getSuperAdminApplications = async (req, res) => {
  try {
    const Application = require("../models/Application");
    const applications = await Application.find({ isDeleted: { $ne: true } })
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
    return res.status(500).json({
      success: false,
      message: "Failed to fetch applications: " + error.message,
    });
  }
};

// ==========================================
// 16. UPDATE ADMIN PERMISSIONS DIRECTLY
// PUT /api/superadmin/admins/:id/permissions
// ==========================================
exports.updateAdminPermissions = async (req, res) => {
  try {
    const { id } = req.params;
    const { permissions } = req.body;

    if (!Array.isArray(permissions)) {
      return res.status(400).json({
        success: false,
        message: "Permissions must be an array of permission IDs.",
      });
    }

    const targetUser = await User.findById(id);
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: "Admin user not found.",
      });
    }

    // Filter out superadmin-only permissions for regular admins
    const SUPERADMIN_RESTRICTED_PERMS = [
      "view_roles",
      "create_roles",
      "edit_roles",
      "delete_roles",
      "manage_roles",
    ];

    let cleanPerms = permissions;
    if (targetUser.role !== "superAdmin") {
      cleanPerms = cleanPerms.filter((p) => !SUPERADMIN_RESTRICTED_PERMS.includes(p) && p !== "*");
    }

    targetUser.permissions = cleanPerms;
    await targetUser.save();

    await logActivity(
      req,
      "Update Admin Permissions",
      "Role Management",
      `SuperAdmin updated permissions for ${targetUser.email} (Count: ${cleanPerms.length})`
    );

    return res.status(200).json({
      success: true,
      message: `Permissions updated successfully for ${targetUser.name}! (${cleanPerms.length} permissions assigned)`,
      data: {
        id: targetUser._id,
        _id: targetUser._id,
        name: targetUser.name,
        email: targetUser.email,
        role: targetUser.role,
        permissions: targetUser.permissions,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update admin permissions: " + error.message,
    });
  }
};



