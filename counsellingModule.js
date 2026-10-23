// =========================================================================
// MBBS COUNSELLING MANAGEMENT SYSTEM - CORE MODULE (MVC WRAPPER)
// Re-exports MVC components for backward compatibility
// =========================================================================

const express = require("express");
const router = express.Router();

const {
  StudentProfile,
} = require("./models");

const {
  verifyToken,
  requireRoles,
  requirePermission,
} = require("./middlewares/authMiddleware");

const { logActivity } = require("./utils/logger");
const { seedCounsellingDefaults } = require("./config/seedData");

const superAdminRoutes = require("./routes/superAdminRoutes");
const counsellingRoutes = require("./routes/counsellingRoutes");

router.use(superAdminRoutes);
router.use(counsellingRoutes);

module.exports = {
  router,
  StudentProfile,
  verifyToken,
  requireRoles,
  requirePermission,
  logActivity,
  seedCounsellingDefaults,
};
