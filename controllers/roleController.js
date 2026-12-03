const { Role } = require("../models");
const PERMISSIONS = require("../permissions");
const { isSuperAdminUser } = require("../middlewares/authMiddleware");

// ==========================================
// 1. GET ALL SYSTEM PERMISSIONS
// GET /getPermissions
// ==========================================

exports.getPermissions = (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      message: "Permissions fetched successfully",
      count: PERMISSIONS.length,
      data: PERMISSIONS,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch permissions",
      error: error.message,
    });
  }
};

// ==========================================
// 2. GET ALL ROLES (Active or Trashed)
// GET /getAllRoles?trashed=true|false
// ==========================================
exports.getAllRoles = async (req, res) => {
  try {
    const { trashed } = req.query;

    // Filter by soft delete status
    const filter = {};
    if (trashed === "true") {
      filter.isDeleted = true;
    } else {
      filter.isDeleted = { $ne: true };
    }

    const roles = await Role.find(filter).sort({ isSuperAdmin: -1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: "Roles fetched successfully",
      count: roles.length,
      data: roles,
    });
  } catch (error) {
    console.log("Get all roles error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch roles",
      error: error.message,
    });
  }
};

// ==========================================
// 3. GET SINGLE ROLE BY ID
// GET /getRoleById/:id
// ==========================================
exports.getRoleById = async (req, res) => {
  try {
    const { id } = req.params;
    const role = await Role.findById(id);

    if (!role) {
      return res.status(404).json({
        success: false,
        message: "Role not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Role fetched successfully",
      data: role,
    });
  } catch (error) {
    console.log("Get role by id error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch role",
      error: error.message,
    });
  }
};

// ==========================================
// 4. ADD NEW ROLE
// POST /addRole
// ==========================================
const SUPERADMIN_RESTRICTED_PERMS = [
  "view_roles",
  "create_roles",
  "edit_roles",
  "delete_roles",
  "manage_roles",
];

// Helper: sanitize permissions for custom roles (exclude superadmin governance)
const sanitizeRolePermissions = (perms) => {
  if (!Array.isArray(perms)) return [];

  // If wildcard '*' is passed, expand to all operational permissions and include '*'
  if (perms.includes("*")) {
    const operationalPerms = PERMISSIONS
      .filter((p) => p.category !== "Role")
      .map((p) => p.id);
    return Array.from(new Set([...operationalPerms, "*"]));
  }

  // Filter out any superadmin restricted permissions from regular roles
  return perms.filter((p) => !SUPERADMIN_RESTRICTED_PERMS.includes(p));
};

exports.addRole = async (req, res) => {
  try {
    const { name, description, permissions, status } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Role name is required",
      });
    }

    const existingRole = await Role.findOne({
      name: new RegExp(`^${name.trim()}$`, "i"),
      isDeleted: { $ne: true },
    });

    if (existingRole) {
      return res.status(400).json({
        success: false,
        message: `Role '${name.trim()}' already exists`,
      });
    }

    // Sanitize permissions - regular roles cannot have superadmin governance permissions
    const cleanPermissions = sanitizeRolePermissions(permissions);

    const newRole = new Role({
      name: name.trim(),
      description: description ? description.trim() : "",
      permissions: cleanPermissions,
      status: status || "active",
      isSuperAdmin: false,
      isDeleted: false,
      deletedAt: null,
    });

    await newRole.save();

    return res.status(201).json({
      success: true,
      message: "Role created successfully with permissions!",
      data: newRole,
    });
  } catch (error) {
    console.log("Add role error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to add role",
      error: error.message,
    });
  }
};

// ==========================================
// 5. UPDATE ROLE
// PUT /updateRole/:id
// ==========================================
exports.updateRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, permissions, status } = req.body;

    const role = await Role.findById(id);

    if (!role) {
      return res.status(404).json({
        success: false,
        message: "Role not found",
      });
    }

    // Protect Super Admin master role from non-superAdmin users
    const isSuperAdmin = isSuperAdminUser(req.user, req.userRole);
    if (role.isSuperAdmin && !isSuperAdmin) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Super Admin master role can only be modified by a Super Administrator.",
      });
    }

    if (name) role.name = name.trim();
    if (description !== undefined) role.description = description.trim();
    if (permissions !== undefined && Array.isArray(permissions)) {
      // If the role being updated is NOT superAdmin, sanitize permissions
      if (!role.isSuperAdmin) {
        role.permissions = sanitizeRolePermissions(permissions);
      } else {
        role.permissions = permissions;
      }
    }
    if (status) role.status = status;

    await role.save();

    return res.status(200).json({
      success: true,
      message: "Role updated successfully",
      data: role,
    });
  } catch (error) {
    console.log("Update role error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update role",
      error: error.message,
    });
  }
};

// ==========================================
// 6. DELETE ROLE (Soft delete by default, or hard delete if ?hard=true)
// DELETE /deleteRole/:id?hard=true|false
// ==========================================
exports.deleteRole = async (req, res) => {
  try {
    const { id } = req.params;
    const isHardDelete = req.query.hard === "true";

    const role = await Role.findById(id);

    if (!role) {
      return res.status(404).json({
        success: false,
        message: "Role not found",
      });
    }

    // Protect Super Admin master role from non-superAdmin users
    const isSuperAdmin = isSuperAdminUser(req.user, req.userRole);
    if (role.isSuperAdmin && !isSuperAdmin) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Super Admin master role can only be modified by a Super Administrator.",
      });
    }

    if (role.isSuperAdmin) {
      return res.status(400).json({
        success: false,
        message: "Super Admin role is protected and cannot be deleted",
      });
    }

    if (isHardDelete) {
      await Role.findByIdAndDelete(id);
      return res.status(200).json({
        success: true,
        message: "Role permanently deleted from database",
      });
    }

    // Soft delete
    role.isDeleted = true;
    role.deletedAt = new Date();
    await role.save();

    return res.status(200).json({
      success: true,
      message: "Role moved to trash (soft deleted)",
      data: role,
    });
  } catch (error) {
    console.log("Delete role error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete role",
      error: error.message,
    });
  }
};

// ==========================================
// 7. PERMANENT / HARD DELETE ROLE
// DELETE /hardDeleteRole/:id
// ==========================================
exports.hardDeleteRole = async (req, res) => {
  try {
    const { id } = req.params;
    const role = await Role.findById(id);

    if (!role) {
      return res.status(404).json({
        success: false,
        message: "Role not found",
      });
    }

    // Protect Super Admin master role from non-superAdmin users
    const isSuperAdmin = isSuperAdminUser(req.user, req.userRole);
    if (role.isSuperAdmin && !isSuperAdmin) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Super Admin master role can only be modified by a Super Administrator.",
      });
    }

    if (role.isSuperAdmin) {
      return res.status(400).json({
        success: false,
        message: "Super Admin role is protected and cannot be permanently deleted",
      });
    }

    await Role.findByIdAndDelete(id);

    return res.status(200).json({
      success: true,
      message: "Role permanently deleted from database",
    });
  } catch (error) {
    console.log("Hard delete role error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to permanently delete role",
      error: error.message,
    });
  }
};

// ==========================================
// 8. RESTORE SOFT DELETED ROLE
// PATCH /restoreRole/:id
// ==========================================
exports.restoreRole = async (req, res) => {
  try {
    const { id } = req.params;
    const role = await Role.findById(id);

    if (!role) {
      return res.status(404).json({
        success: false,
        message: "Role not found",
      });
    }

    // Protect Super Admin master role from non-superAdmin users
    const isSuperAdmin = isSuperAdminUser(req.user, req.userRole);
    if (role.isSuperAdmin && !isSuperAdmin) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Super Admin master role can only be modified by a Super Administrator.",
      });
    }

    if (!role.isDeleted) {
      return res.status(400).json({
        success: false,
        message: "Role is not in trash",
      });
    }

    role.isDeleted = false;
    role.deletedAt = null;
    await role.save();

    return res.status(200).json({
      success: true,
      message: "Role restored successfully from trash",
      data: role,
    });
  } catch (error) {
    console.log("Restore role error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to restore role",
      error: error.message,
    });
  }
};
