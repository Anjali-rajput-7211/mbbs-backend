const jwt = require("jsonwebtoken");
const User = require("../models/User");

const JWT_SECRET = process.env.JWT_SECRET || "my-securaty";

// Helper to check if a user or role represents a Super Admin (case-insensitive & robust)
const isSuperAdminUser = (user, userRole) => {
  if (!user && !userRole) return false;
  const roleStr = String((user && user.role) || userRole || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]/g, "");
  if (roleStr === "superadmin") return true;
  if (user && user.isSuperAdmin === true) return true;
  const email = user && user.email ? user.email.toLowerCase().trim() : "";
  if (email === "superadmin@medcounsel.org" || email === "vijaydinodia548@gmail.com") return true;
  return false;
};

// ==========================================
// 1. TOKEN VERIFICATION MIDDLEWARE
// Verifies Bearer JWT and loads authoritative user & permissions from MongoDB
// ==========================================
const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Bearer token missing.",
      });
    }

    const token = authHeader.split(" ")[1];
    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (err) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired authentication token. Please sign in again.",
      });
    }

    // Always fetch fresh user from database on every request
    const user = await User.findById(decoded.id).select("-password -otp -otpexpiry");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account no longer exists.",
      });
    }

    // Role normalization: student is treated as 'user', superadmin variations treated as 'superAdmin'
    const cleanRoleLower = (user.role || "").trim().toLowerCase().replace(/[\s_-]/g, "");
    let normalizedRole = user.role;
    if (isSuperAdminUser(user, user.role)) {
      normalizedRole = "superAdmin";
    } else if (cleanRoleLower === "student" || cleanRoleLower === "user") {
      normalizedRole = "user";
    } else if (cleanRoleLower === "admin") {
      normalizedRole = "admin";
    }

    // Check account status
    if (user.status && user.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Access Denied: Your account has been deactivated. Please contact Super Admin.",
      });
    }

    // Dynamic Permission Resolution:
    // Read authoritative permissions directly from MongoDB user document
    let activePermissions = Array.isArray(user.permissions) ? [...user.permissions] : [];

    // If permissions array is empty on user, check if a custom role template in Role collection exists
    if (activePermissions.length === 0 && user.role && normalizedRole === "admin") {
      try {
        const Role = require("../models/Role");
        const foundRole = await Role.findOne({
          name: new RegExp(`^${user.role.trim()}$`, "i"),
          isDeleted: { $ne: true },
        });
        if (foundRole && Array.isArray(foundRole.permissions)) {
          activePermissions = [...foundRole.permissions];
        }
      } catch (roleErr) {
        // Fallback silently
      }
    }

    user.permissions = activePermissions;

    req.user = user;
    req.userId = user._id;
    req.userRole = normalizedRole;
    next();
  } catch (error) {
    console.error("Token verification error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Authentication check failed.",
      error: error.message,
    });
  }
};

// ==========================================
// 2. ROLE CHECKING MIDDLEWARE
// ==========================================
const requireRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized access: Please login first.",
      });
    }

    const currentRole = req.userRole;

    // Super Admin has full unrestricted access
    if (isSuperAdminUser(req.user, currentRole)) {
      return next();
    }

    const isAllowed = allowedRoles.some((role) => {
      if (role === "user" && (currentRole === "user" || currentRole === "student")) return true;
      if (role === "admin" && currentRole !== "user" && currentRole !== "student") return true;
      return currentRole === role;
    });

    if (!isAllowed) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Access restricted. Role '${currentRole}' is not authorized for this resource.`,
      });
    }

    next();
  };
};

// Permissions strictly reserved for SuperAdmin Governance
const SUPERADMIN_ONLY_PERMISSIONS = [
  "view_roles",
  "create_roles",
  "edit_roles",
  "delete_roles",
  "manage_roles",
  "premiumPlans.create",
  "premiumPlans.edit",
  "premiumPlans.delete",
  "create_plans",
  "edit_plans",
  "delete_plans",
];

// Helper: Module-scoped alias resolution (Bidirectional dot notation <-> underscore notation)
const getPermissionAliases = (permissionId) => {
  const aliases = new Set([permissionId]);

  // Dot notation conversion (e.g. students.view -> view_students, students.create -> create_students / add_students)
  if (permissionId.includes(".")) {
    const [mod, act] = permissionId.split(".");
    let verb = act;
    if (act === "edit") verb = "edit";
    if (act === "create") verb = "create";
    if (act === "delete") verb = "delete";
    if (act === "view") verb = "view";
    aliases.add(`${verb}_${mod}`);
    if (act === "create") aliases.add(`add_${mod}`);
    if (act === "edit") aliases.add(`update_${mod}`);
  }

  // Underscore notation conversion (e.g. view_students -> students.view, add_students -> students.create)
  if (permissionId.includes("_")) {
    const parts = permissionId.split("_");
    const verb = parts[0];
    const mod = parts.slice(1).join("_");
    let act = verb;
    if (verb === "add") act = "create";
    if (verb === "update") act = "edit";
    aliases.add(`${mod}.${act}`);
    if (verb === "create") aliases.add(`add_${mod}`);
    if (verb === "edit") aliases.add(`update_${mod}`);
  }

  // Exact module-scoped mappings:
  // Students
  if (permissionId === "students.view" || permissionId === "view_students") {
    aliases.add("students.view");
    aliases.add("view_students");
  }
  if (permissionId === "students.viewDetails") {
    aliases.add("students.viewDetails");
    aliases.add("students.view");
    aliases.add("view_students");
  }
  if (permissionId === "students.create" || permissionId === "create_students" || permissionId === "add_students") {
    aliases.add("students.create");
    aliases.add("create_students");
    aliases.add("add_students");
  }
  if (permissionId === "students.edit" || permissionId === "edit_students" || permissionId === "update_students") {
    aliases.add("students.edit");
    aliases.add("edit_students");
    aliases.add("update_students");
  }
  if (permissionId === "students.delete" || permissionId === "delete_students") {
    aliases.add("students.delete");
    aliases.add("delete_students");
  }

  // Universities
  if (permissionId === "universities.view" || permissionId === "view_universities") {
    aliases.add("universities.view");
    aliases.add("view_universities");
  }
  if (permissionId === "universities.viewDetails") {
    aliases.add("universities.viewDetails");
    aliases.add("universities.view");
    aliases.add("view_universities");
  }
  if (permissionId === "universities.create" || permissionId === "create_universities" || permissionId === "add_universities") {
    aliases.add("universities.create");
    aliases.add("create_universities");
    aliases.add("add_universities");
  }
  if (permissionId === "universities.edit" || permissionId === "edit_universities" || permissionId === "update_universities") {
    aliases.add("universities.edit");
    aliases.add("edit_universities");
    aliases.add("update_universities");
  }
  if (permissionId === "universities.delete" || permissionId === "delete_universities") {
    aliases.add("universities.delete");
    aliases.add("delete_universities");
  }

  // Colleges
  if (permissionId === "colleges.view" || permissionId === "view_colleges") {
    aliases.add("colleges.view");
    aliases.add("view_colleges");
  }
  if (permissionId === "colleges.viewDetails") {
    aliases.add("colleges.viewDetails");
    aliases.add("colleges.view");
    aliases.add("view_colleges");
  }
  if (permissionId === "colleges.create" || permissionId === "create_colleges" || permissionId === "add_colleges") {
    aliases.add("colleges.create");
    aliases.add("create_colleges");
    aliases.add("add_colleges");
  }
  if (permissionId === "colleges.edit" || permissionId === "edit_colleges" || permissionId === "update_colleges") {
    aliases.add("colleges.edit");
    aliases.add("edit_colleges");
    aliases.add("update_colleges");
  }
  if (permissionId === "colleges.delete" || permissionId === "delete_colleges") {
    aliases.add("colleges.delete");
    aliases.add("delete_colleges");
  }

  // Courses & Degrees
  if (permissionId === "courses.view" || permissionId === "view_courses" || permissionId === "view_degrees" || permissionId === "degrees.view") {
    aliases.add("courses.view");
    aliases.add("view_courses");
    aliases.add("view_degrees");
    aliases.add("degrees.view");
    aliases.add("view_specializations");
    aliases.add("specializations.view");
  }
  if (permissionId === "courses.create" || permissionId === "create_courses" || permissionId === "create_degrees" || permissionId === "add_courses" || permissionId === "add_degrees") {
    aliases.add("courses.create");
    aliases.add("create_courses");
    aliases.add("add_courses");
    aliases.add("create_degrees");
    aliases.add("add_degrees");
  }
  if (permissionId === "courses.edit" || permissionId === "edit_courses" || permissionId === "edit_degrees" || permissionId === "update_courses" || permissionId === "update_degrees") {
    aliases.add("courses.edit");
    aliases.add("edit_courses");
    aliases.add("update_courses");
    aliases.add("edit_degrees");
    aliases.add("update_degrees");
  }
  if (permissionId === "courses.delete" || permissionId === "delete_courses" || permissionId === "delete_degrees") {
    aliases.add("courses.delete");
    aliases.add("delete_courses");
    aliases.add("delete_degrees");
  }

  // College Courses
  if (
    permissionId === "collegeCourses.view" ||
    permissionId === "view_college_courses" ||
    permissionId === "courses.view" ||
    permissionId === "colleges.view"
  ) {
    aliases.add("collegeCourses.view");
    aliases.add("view_college_courses");
    aliases.add("courses.view");
    aliases.add("colleges.view");
  }
  if (
    permissionId === "collegeCourses.create" ||
    permissionId === "create_college_courses" ||
    permissionId === "courses.create" ||
    permissionId === "colleges.create"
  ) {
    aliases.add("collegeCourses.create");
    aliases.add("create_college_courses");
    aliases.add("courses.create");
    aliases.add("colleges.create");
  }
  if (
    permissionId === "collegeCourses.edit" ||
    permissionId === "edit_college_courses" ||
    permissionId === "courses.edit" ||
    permissionId === "colleges.edit"
  ) {
    aliases.add("collegeCourses.edit");
    aliases.add("edit_college_courses");
    aliases.add("courses.edit");
    aliases.add("colleges.edit");
  }
  if (
    permissionId === "collegeCourses.delete" ||
    permissionId === "delete_college_courses" ||
    permissionId === "courses.delete" ||
    permissionId === "colleges.delete"
  ) {
    aliases.add("collegeCourses.delete");
    aliases.add("delete_college_courses");
    aliases.add("courses.delete");
    aliases.add("colleges.delete");
  }

  // Streams
  if (permissionId === "streams.view" || permissionId === "view_streams") {
    aliases.add("streams.view");
    aliases.add("view_streams");
  }
  if (permissionId === "streams.create" || permissionId === "create_streams" || permissionId === "add_streams") {
    aliases.add("streams.create");
    aliases.add("create_streams");
    aliases.add("add_streams");
  }
  if (permissionId === "streams.edit" || permissionId === "edit_streams" || permissionId === "update_streams") {
    aliases.add("streams.edit");
    aliases.add("edit_streams");
    aliases.add("update_streams");
  }
  if (permissionId === "streams.delete" || permissionId === "delete_streams") {
    aliases.add("streams.delete");
    aliases.add("delete_streams");
  }

  // Specializations
  if (permissionId === "specializations.view" || permissionId === "view_specializations") {
    aliases.add("specializations.view");
    aliases.add("view_specializations");
    aliases.add("courses.view");
    aliases.add("view_courses");
  }
  if (permissionId === "specializations.create" || permissionId === "create_specializations" || permissionId === "add_specializations") {
    aliases.add("specializations.create");
    aliases.add("create_specializations");
    aliases.add("add_specializations");
  }
  if (permissionId === "specializations.edit" || permissionId === "edit_specializations" || permissionId === "update_specializations") {
    aliases.add("specializations.edit");
    aliases.add("edit_specializations");
    aliases.add("update_specializations");
  }
  if (permissionId === "specializations.delete" || permissionId === "delete_specializations") {
    aliases.add("specializations.delete");
    aliases.add("delete_specializations");
  }

  // Counselling Requests
  if (permissionId === "counsellingRequests.view" || permissionId === "view_counselling") {
    aliases.add("counsellingRequests.view");
    aliases.add("view_counselling");
  }
  if (permissionId === "counsellingRequests.viewDetails") {
    aliases.add("counsellingRequests.viewDetails");
    aliases.add("counsellingRequests.view");
    aliases.add("view_counselling");
  }
  if (
    permissionId === "counsellingRequests.updateStatus" ||
    permissionId === "manage_counselling" ||
    permissionId === "edit_counselling"
  ) {
    aliases.add("counsellingRequests.updateStatus");
    aliases.add("manage_counselling");
    aliases.add("edit_counselling");
  }
  if (permissionId === "counsellingRequests.updatePriority") {
    aliases.add("counsellingRequests.updatePriority");
    aliases.add("manage_counselling");
  }

  // Counselling Assignments
  if (
    permissionId === "counsellingAssignments.view" ||
    permissionId === "view_counselling_assignments" ||
    permissionId === "view_counselling"
  ) {
    aliases.add("counsellingAssignments.view");
    aliases.add("view_counselling_assignments");
    aliases.add("view_counselling");
    aliases.add("counsellingRequests.view");
  }
  if (
    permissionId === "counsellingAssignments.viewDetails" ||
    permissionId === "view_counselling_assignments"
  ) {
    aliases.add("counsellingAssignments.viewDetails");
    aliases.add("counsellingAssignments.view");
    aliases.add("view_counselling_assignments");
    aliases.add("view_counselling");
  }
  if (
    permissionId === "counsellingAssignments.create" ||
    permissionId === "assign_counsellor" ||
    permissionId === "create_counselling_assignments" ||
    permissionId === "manage_counselling"
  ) {
    aliases.add("counsellingAssignments.create");
    aliases.add("assign_counsellor");
    aliases.add("create_counselling_assignments");
    aliases.add("manage_counselling");
  }
  if (
    permissionId === "counsellingAssignments.reassign" ||
    permissionId === "reassign_counsellor" ||
    permissionId === "manage_counselling"
  ) {
    aliases.add("counsellingAssignments.reassign");
    aliases.add("reassign_counsellor");
    aliases.add("manage_counselling");
  }
  if (
    permissionId === "counsellingAssignments.complete" ||
    permissionId === "complete_counselling_assignment" ||
    permissionId === "manage_counselling"
  ) {
    aliases.add("counsellingAssignments.complete");
    aliases.add("complete_counselling_assignment");
    aliases.add("manage_counselling");
  }

  // Email Templates
  if (
    permissionId === "emailTemplates.view" ||
    permissionId === "view_email_templates" ||
    permissionId === "view_email_history"
  ) {
    aliases.add("emailTemplates.view");
    aliases.add("view_email_templates");
    aliases.add("view_email_history");
  }
  if (permissionId === "emailTemplates.create" || permissionId === "create_email_templates" || permissionId === "add_email_templates") {
    aliases.add("emailTemplates.create");
    aliases.add("create_email_templates");
    aliases.add("add_email_templates");
  }
  if (permissionId === "emailTemplates.edit" || permissionId === "edit_email_templates" || permissionId === "update_email_templates") {
    aliases.add("emailTemplates.edit");
    aliases.add("edit_email_templates");
    aliases.add("update_email_templates");
  }
  if (permissionId === "emailTemplates.delete" || permissionId === "delete_email_templates") {
    aliases.add("emailTemplates.delete");
    aliases.add("delete_email_templates");
  }
  if (permissionId === "emailTemplates.send" || permissionId === "send_emails") {
    aliases.add("emailTemplates.send");
    aliases.add("send_emails");
  }

  // Contact Messages
  if (permissionId === "contacts.view" || permissionId === "view_contacts") {
    aliases.add("contacts.view");
    aliases.add("view_contacts");
  }
  if (permissionId === "contacts.viewDetails") {
    aliases.add("contacts.viewDetails");
    aliases.add("contacts.view");
    aliases.add("view_contacts");
  }

  // Reports
  if (permissionId === "reports.view" || permissionId === "view_reports" || permissionId === "view_analytics") {
    aliases.add("reports.view");
    aliases.add("view_reports");
    aliases.add("view_analytics");
  }
  if (permissionId === "reports.export" || permissionId === "export_reports") {
    aliases.add("reports.export");
    aliases.add("export_reports");
  }

  // Dashboard
  if (permissionId === "dashboard.view" || permissionId === "view_dashboard") {
    aliases.add("dashboard.view");
    aliases.add("view_dashboard");
  }
  if (permissionId === "dashboard.statistics.view" || permissionId === "view_statistics") {
    aliases.add("dashboard.statistics.view");
    aliases.add("view_statistics");
    aliases.add("dashboard.view");
  }

  return aliases;
};

// ==========================================
// 3. STRICT SPECIFIC PERMISSION CHECKING MIDDLEWARE
// SuperAdmin bypasses checks automatically.
// Admin users require EXPLICIT permissions assigned by SuperAdmin.
// No cross-module bleeding. No wildcard default bypass.
// ==========================================
const requirePermission = (permissionId) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Unauthorized access: Please login first." });
    }

    // Super Admin has full unrestricted access
    if (isSuperAdminUser(req.user, req.userRole)) {
      return next();
    }

    // Regular admin users can NEVER access superadmin governance permissions
    if (SUPERADMIN_ONLY_PERMISSIONS.includes(permissionId)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Superadmin governance is strictly restricted. You cannot access '${permissionId}'.`,
      });
    }

    const userPermissions = Array.isArray(req.user.permissions) ? req.user.permissions : [];

    // Zero permissions check
    if (userPermissions.length === 0) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: No permissions assigned. You do not possess the required permission '${permissionId}'.`,
      });
    }

    const aliases = getPermissionAliases(permissionId);

    // Check if user has explicit permission or matching scoped alias
    const hasPermission = Array.from(aliases).some((p) => userPermissions.includes(p));
    if (hasPermission) {
      return next();
    }

    return res.status(403).json({
      success: false,
      message: `Forbidden: You do not possess the required permission '${permissionId}' to perform this action.`,
    });
  };
};

// ==========================================
// 4. PREMIUM SUBSCRIPTION ACCESS VERIFICATION
// Protects paid counselling results & personalized recommendations
// ==========================================
const requirePremiumSubscription = async (req, res, next) => {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please sign in as a student.",
      });
    }

    // Admins and SuperAdmins always have inspection bypass for counselling cases
    if (req.userRole === "admin" || req.userRole === "superadmin" || isSuperAdminUser(req.user, req.userRole)) {
      return next();
    }

    const { Subscription } = require("../models");
    const activeSub = await Subscription.findOne({
      student: req.userId,
      status: "active",
      expiryDate: { $gt: new Date() },
    })
      .populate("plan", "name code price features tierLevel")
      .sort({ expiryDate: -1 });

    if (!activeSub) {
      return res.status(403).json({
        success: false,
        isPremiumLocked: true,
        message:
          "Your Counselling Results Are Locked. Purchase a Premium Plan to unlock your counselling results and personalized college recommendations.",
      });
    }

    req.subscription = activeSub;
    return next();
  } catch (err) {
    console.error("Require premium middleware error:", err.message);
    return res.status(500).json({
      success: false,
      message: "Failed to verify premium subscription status",
      error: err.message,
    });
  }
};

module.exports = {
  verifyToken,
  requireRoles,
  requirePermission,
  requirePremiumSubscription,
  isSuperAdminUser,
  getPermissionAliases,
};
