const jwt = require("jsonwebtoken");
const User = require("../models/User");

const JWT_SECRET = process.env.JWT_SECRET || "my-securaty";

// ==========================================
// 1. TOKEN VERIFICATION MIDDLEWARE
// Verifies Bearer JWT and attaches req.user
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

    const user = await User.findById(decoded.id).select("-password -otp -otpexpiry");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account no longer exists.",
      });
    }

    // Role normalization: student is treated as 'user'
    const normalizedRole = user.role === "student" ? "user" : user.role;

    // Check account status
    if (user.status && user.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Access Denied: Your account has been deactivated. Please contact Super Admin.",
      });
    }

    // Dynamic Role Permissions Resolution:
    // If the user's role corresponds to an entry in the Role collection, merge those permissions
    let activePermissions = Array.isArray(user.permissions) ? [...user.permissions] : [];
    if (user.role && user.role !== "student" && user.role !== "user") {
      try {
        const Role = require("../models/Role");
        const foundRole = await Role.findOne({
          name: new RegExp(`^${user.role.trim()}$`, "i"),
          isDeleted: { $ne: true },
        });
        if (foundRole && Array.isArray(foundRole.permissions)) {
          activePermissions = Array.from(new Set([...activePermissions, ...foundRole.permissions]));
        }
      } catch (roleErr) {
        // Fallback silently to existing permissions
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
// Allows specific roles (superAdmin bypasses checks)
// ==========================================
const requireRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized access: Please login first.",
      });
    }

    const currentRole = req.userRole; // 'superAdmin', 'admin', 'user', etc.

    // Super Admin has full unrestricted access
    if (currentRole === "superAdmin") {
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

// Permissions reserved strictly for Super Admin (cannot be accessed by an admin, even with '*')
const SUPERADMIN_ONLY_PERMISSIONS = [
  "view_roles",
  "create_roles",
  "edit_roles",
  "delete_roles",
  "manage_roles",
];

// ==========================================
// 3. SPECIFIC PERMISSION CHECKING MIDDLEWARE
// Validates granular permissions for Admin users
// SuperAdmin bypasses checks automatically
// Wildcard '*' grants all operational permissions (excluding superadmin permissions)
// ==========================================
const requirePermission = (permissionId) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Unauthorized access." });
    }

    // Super Admin has full unrestricted access
    if (req.userRole === "superAdmin") {
      return next();
    }

    // Regular admin can NEVER access superadmin-only permissions even with '*'
    if (SUPERADMIN_ONLY_PERMISSIONS.includes(permissionId)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Superadmin access is strictly restricted and cannot be granted to admin accounts.",
      });
    }

    const userPermissions = Array.isArray(req.user.permissions) ? req.user.permissions : [];

    // Wildcard '*' grants all standard admin permissions
    if (userPermissions.includes("*")) {
      return next();
    }

    // Helper: Build aliases (e.g. create_colleges <-> add_colleges, colleges.view <-> view_colleges)
    const aliases = new Set([permissionId]);

    // Handle dot notation conversion (e.g., universities.view -> view_universities, universities.update -> edit_universities)
    if (permissionId.includes(".")) {
      const [entity, action] = permissionId.split(".");
      let verb = action;
      if (action === "update") verb = "edit";
      if (action === "create") verb = "create";
      aliases.add(`${verb}_${entity}`);
      if (action === "create") aliases.add(`add_${entity}`);
      if (action === "update") aliases.add(`update_${entity}`);
    }

    // Handle underscore notation conversion (e.g., view_universities -> universities.view, edit_universities -> universities.update)
    if (permissionId.includes("_")) {
      const parts = permissionId.split("_");
      const verb = parts[0];
      const entity = parts.slice(1).join("_");
      let action = verb;
      if (verb === "edit") action = "update";
      aliases.add(`${entity}.${action}`);
      if (verb === "create") {
        aliases.add(`add_${entity}`);
        aliases.add(`${entity}.create`);
      } else if (verb === "add") {
        aliases.add(`create_${entity}`);
        aliases.add(`${entity}.create`);
      } else if (verb === "edit") {
        aliases.add(`update_${entity}`);
        aliases.add(`${entity}.update`);
      }
    }

    if (permissionId === "view_email_templates" || permissionId === "email_templates.view") {
      aliases.add("manage_email_templates");
    } else if (permissionId === "manage_email_templates") {
      aliases.add("view_email_templates");
      aliases.add("create_email_templates");
      aliases.add("edit_email_templates");
    }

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

module.exports = {
  verifyToken,
  requireRoles,
  requirePermission,
};
