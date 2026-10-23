// ==========================================
// AUDIT LOGGER UTILITY (BEGINNER FRIENDLY)
// ActivityLog collection removed as requested
// ==========================================

const logActivity = async (req, action, moduleName, details = "") => {
  // Safe no-op logger without DB persistence
  return;
};

module.exports = {
  logActivity,
};
