const express = require("express");
const router = express.Router();
const emailTemplateController = require("../controllers/emailTemplateController");
const { verifyToken, requirePermission } = require("../middlewares/authMiddleware");

// ==========================================
// EMAIL TEMPLATES ROUTES (BEGINNER FRIENDLY)
// Protected by token and granular permissions
// Super Admin bypasses restrictions automatically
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

// 2. Get Single Template By ID (requires view_email_templates)
router.get(
  "/api/email-templates/:id",
  verifyToken,
  requirePermission("view_email_templates"),
  emailTemplateController.getEmailTemplateById
);

// 3. Add New Template (requires create_email_templates)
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

// 4. Update Template (requires edit_email_templates)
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

// 5. Delete Template (requires delete_email_templates)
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

// 6. Preview / Render Email Template with variables
router.post(
  "/api/email-templates/:id/preview",
  verifyToken,
  requirePermission("view_email_templates"),
  emailTemplateController.renderEmailTemplate
);

module.exports = router;
