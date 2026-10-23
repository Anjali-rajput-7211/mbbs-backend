const { EmailTemplate } = require("../models");
const { logActivity } = require("../utils/logger");

// ==========================================
// EMAIL TEMPLATE CONTROLLER (BEGINNER FRIENDLY)
// Simple CRUD: Name/Title, Subject, Body/Description, Status
// Supports simple variables: {{studentName}}, {{applicationId}}, {{collegeName}}, {{universityName}}
// ==========================================

// 1. GET ALL EMAIL TEMPLATES
// GET /api/email-templates or /getAllEmailTemplates
exports.getEmailTemplates = async (req, res) => {
  try {
    const { search, status } = req.query;

    // 1. Prepare search query
    let query = {};
    if (status && status !== "all") {
      query.status = status;
    }

    if (search && search.trim()) {
      query.$or = [
        { title: { $regex: search.trim(), $options: "i" } },
        { subject: { $regex: search.trim(), $options: "i" } },
        { description: { $regex: search.trim(), $options: "i" } },
      ];
    }

    // 2. Fetch all templates from database, sorted by newest first
    const templates = await EmailTemplate.find(query).sort({ createdAt: -1 });

    // 3. Return success response
    return res.status(200).json({
      success: true,
      message: "Email templates retrieved successfully",
      count: templates.length,
      data: templates,
    });
  } catch (error) {
    console.error("Get Email Templates error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve email templates",
      error: error.message,
    });
  }
};

exports.getAllTemplates = exports.getEmailTemplates;

// 2. GET SINGLE EMAIL TEMPLATE BY ID
// GET /api/email-templates/:id
exports.getEmailTemplateById = async (req, res) => {
  try {
    const { id } = req.params;

    const foundTemplate = await EmailTemplate.findById(id);

    if (!foundTemplate) {
      return res.status(404).json({
        success: false,
        message: "Email template not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Email template found",
      data: foundTemplate,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to find email template: " + error.message,
    });
  }
};

exports.getTemplateById = exports.getEmailTemplateById;

// 3. CREATE NEW EMAIL TEMPLATE
// POST /api/email-templates or /addEmailTemplate
exports.createEmailTemplate = async (req, res) => {
  try {
    const { title, name, subject, description, body, status } = req.body;

    const templateTitle = (name || title || "").trim();
    const templateBody = (body || description || "").trim();
    const templateSubject = (subject || templateTitle).trim();

    // 1. Validate inputs
    if (!templateTitle) {
      return res.status(400).json({
        success: false,
        message: "Template name / title is required",
      });
    }

    if (!templateBody) {
      return res.status(400).json({
        success: false,
        message: "Template email body / description is required",
      });
    }

    // 2. Save new template in MongoDB
    const newTemplate = await EmailTemplate.create({
      title: templateTitle,
      subject: templateSubject,
      description: templateBody,
      status: status || "active",
    });

    // 3. Log activity for audit
    await logActivity(
      req,
      "Create Email Template",
      "Communications",
      `Created template: ${newTemplate.title}`
    );

    // 4. Return success response
    return res.status(201).json({
      success: true,
      message: "Email template created successfully",
      data: newTemplate,
    });
  } catch (error) {
    console.error("Create Email Template error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to create email template: " + error.message,
    });
  }
};

exports.createTemplate = exports.createEmailTemplate;

// 4. UPDATE EMAIL TEMPLATE
// PUT /api/email-templates/:id or /updateEmailTemplate/:id
exports.updateEmailTemplate = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, name, subject, description, body, status } = req.body;

    const template = await EmailTemplate.findById(id);
    if (!template) {
      return res.status(404).json({
        success: false,
        message: "Email template not found",
      });
    }

    if (name || title) template.title = (name || title).trim();
    if (subject !== undefined) template.subject = subject.trim();
    if (body || description) template.description = (body || description).trim();
    if (status) template.status = status;

    await template.save();

    await logActivity(
      req,
      "Update Email Template",
      "Communications",
      `Updated template: ${template.title}`
    );

    return res.status(200).json({
      success: true,
      message: "Email template updated successfully",
      data: template,
    });
  } catch (error) {
    console.error("Update Email Template error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update email template: " + error.message,
    });
  }
};

exports.updateTemplate = exports.updateEmailTemplate;

// 5. DELETE EMAIL TEMPLATE
// DELETE /api/email-templates/:id or /deleteEmailTemplate/:id
exports.deleteEmailTemplate = async (req, res) => {
  try {
    const { id } = req.params;

    const deletedTemplate = await EmailTemplate.findByIdAndDelete(id);

    if (!deletedTemplate) {
      return res.status(404).json({
        success: false,
        message: "Email template not found",
      });
    }

    await logActivity(
      req,
      "Delete Email Template",
      "Communications",
      `Deleted template: ${deletedTemplate.title}`
    );

    return res.status(200).json({
      success: true,
      message: "Email template deleted successfully",
      data: deletedTemplate,
    });
  } catch (error) {
    console.error("Delete Email Template error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete email template: " + error.message,
    });
  }
};

exports.deleteTemplate = exports.deleteEmailTemplate;

// 6. PREVIEW / RENDER EMAIL TEMPLATE WITH VARIABLES
// POST /api/email-templates/:id/preview
// Replaces {{studentName}}, {{applicationId}}, {{collegeName}}, {{universityName}}
exports.renderEmailTemplate = async (req, res) => {
  try {
    const { id } = req.params;
    const { studentName, applicationId, collegeName, universityName } = req.body;

    const template = await EmailTemplate.findById(id);
    if (!template) {
      return res.status(404).json({
        success: false,
        message: "Email template not found",
      });
    }

    const replaceVars = (text) => {
      if (!text) return "";
      return text
        .replace(/\{\{studentName\}\}/g, studentName || "John Doe")
        .replace(/\{\{applicationId\}\}/g, applicationId || "APP-2026-10001")
        .replace(/\{\{collegeName\}\}/g, collegeName || "All India Institute of Medical Sciences")
        .replace(/\{\{universityName\}\}/g, universityName || "National Medical University");
    };

    return res.status(200).json({
      success: true,
      message: "Template rendered successfully",
      data: {
        id: template._id,
        title: template.title,
        subject: replaceVars(template.subject || template.title),
        body: replaceVars(template.description),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to render email template: " + error.message,
    });
  }
};
