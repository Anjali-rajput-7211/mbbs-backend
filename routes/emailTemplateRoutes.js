const express = require("express");
const router = express.Router();
const emailTemplateController = require("../controllers/emailTemplateController");
const { verifyToken, requirePermission } = require("../middlewares/authMiddleware");

// Helper middleware: Checks if admin has permission 'send_emails' or fallback 'create_email_templates'
const checkSendPermission = (req, res, next) => {
  if (req.userRole === "superAdmin") return next();
  const userPermissions = Array.isArray(req.user.permissions) ? req.user.permissions : [];
  if (
    userPermissions.includes("*") ||
    userPermissions.includes("send_emails") ||
    userPermissions.includes("create_email_templates") ||
    userPermissions.includes("emailTemplates.send") ||
    userPermissions.includes("emailTemplates.create")
  ) {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: "Forbidden: You do not have permission to send emails.",
  });
};

// Helper middleware: Checks if admin has permission 'view_email_history' or fallback 'view_email_templates'
const checkHistoryPermission = (req, res, next) => {
  if (req.userRole === "superAdmin") return next();
  const userPermissions = Array.isArray(req.user.permissions) ? req.user.permissions : [];
  if (
    userPermissions.includes("*") ||
    userPermissions.includes("view_email_history") ||
    userPermissions.includes("view_email_templates") ||
    userPermissions.includes("emailTemplates.view")
  ) {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: "Forbidden: You do not have permission to view email history.",
  });
};

// ==========================================
// EMAIL TEMPLATES & SENDING ROUTES
// ==========================================

// 1. Get All Templates (requires view_email_templates)
router.get(
  "/api/email-templates",
  verifyToken,
  requirePermission("view_email_templates"),
  emailTemplateController.getEmailTemplates
);
router.get(
  "/getAllEmailTemplates",
  verifyToken,
  requirePermission("view_email_templates"),
  emailTemplateController.getEmailTemplates
);

// 2. Get Eligible Email Recipients (Students & Candidates)
router.get(
  "/api/email-recipients",
  verifyToken,
  emailTemplateController.getEmailRecipients
);

// 3. Get Single Template By ID
router.get(
  "/api/email-templates/:id",
  verifyToken,
  requirePermission("view_email_templates"),
  emailTemplateController.getEmailTemplateById
);

// 4. Add New Template
router.post(
  "/api/email-templates",
  verifyToken,
  requirePermission("create_email_templates"),
  emailTemplateController.createEmailTemplate
);
router.post(
  "/addEmailTemplate",
  verifyToken,
  requirePermission("create_email_templates"),
  emailTemplateController.createEmailTemplate
);

// 5. Update Template
router.put(
  "/api/email-templates/:id",
  verifyToken,
  requirePermission("edit_email_templates"),
  emailTemplateController.updateEmailTemplate
);
router.put(
  "/updateEmailTemplate/:id",
  verifyToken,
  requirePermission("edit_email_templates"),
  emailTemplateController.updateEmailTemplate
);

// 6. Update / Toggle Template Status (active / inactive)
router.patch(
  "/api/email-templates/:id/status",
  verifyToken,
  requirePermission("edit_email_templates"),
  emailTemplateController.updateEmailTemplateStatus
);
router.patch(
  "/updateEmailTemplateStatus/:id",
  verifyToken,
  requirePermission("edit_email_templates"),
  emailTemplateController.updateEmailTemplateStatus
);

// 7. Duplicate Email Template
router.post(
  "/api/email-templates/:id/duplicate",
  verifyToken,
  requirePermission("create_email_templates"),
  emailTemplateController.duplicateEmailTemplate
);

// 8. Delete Template
router.delete(
  "/api/email-templates/:id",
  verifyToken,
  requirePermission("delete_email_templates"),
  emailTemplateController.deleteEmailTemplate
);
router.delete(
  "/deleteEmailTemplate/:id",
  verifyToken,
  requirePermission("delete_email_templates"),
  emailTemplateController.deleteEmailTemplate
);

// 9. Preview / Render Email Template with authoritative data
router.post(
  "/api/email-templates/:id/preview",
  verifyToken,
  requirePermission("view_email_templates"),
  emailTemplateController.previewEmailTemplate
);

// 10. Send Email with Template (Individual or Bulk)
router.post(
  "/api/email/send",
  verifyToken,
  checkSendPermission,
  emailTemplateController.sendEmailWithTemplate
);
router.post(
  "/api/email-templates/:id/send",
  verifyToken,
  checkSendPermission,
  emailTemplateController.sendEmailWithTemplate
);

// 11. View Email Sending History Log
router.get(
  "/api/email-history",
  verifyToken,
  checkHistoryPermission,
  emailTemplateController.getEmailHistory
);

module.exports = router;
