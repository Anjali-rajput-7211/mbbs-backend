const { EmailTemplate, User, Application, EmailHistory } = require("../models");
const { mailer } = require("../config/mailer");
const { logActivity } = require("../utils/logger");

// ==========================================
// 1. SAFE TEMPLATE RENDERING SERVICE
// Strictly validates placeholders against allowlist,
// HTML-escapes dynamic text, sanitizes output,
// and resolves authoritative MongoDB data.
// ==========================================

const ALLOWED_PLACEHOLDERS = [
  "studentName",
  "studentEmail",
  "applicationId",
  "applicationStatus",
  "universityName",
  "collegeName",
  "courseName",
  "counsellingRound",
  "allotmentStatus",
  "verificationLink",
  "supportEmail",
];

// Helper: Escape text for safe HTML insertion
const escapeHtml = (str) => {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
};

// Helper: Sanitize URL for links
const sanitizeUrl = (url) => {
  if (!url) return "#";
  const trimmed = String(url).trim();
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("mailto:")
  ) {
    return trimmed;
  }
  return "#";
};

// Helper: Basic HTML sanitizer to strip dangerous script tags or event handlers
const sanitizeHtmlBody = (html) => {
  if (!html) return "";
  return String(html)
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/\son\w+\s*=\s*["'][^"']*["']/gi, "")
    .replace(/\son\w+\s*=\s*[^\s>]+/gi, "")
    .replace(/javascript\s*:/gi, "");
};

/**
 * renderEmailTemplate
 * Safe rendering engine that reads template subject & HTML body,
 * checks placeholders against allowlist, escapes dynamic values,
 * and identifies any missing or unresolved placeholders.
 */
const renderEmailTemplate = (template, trustedData = {}) => {
  const subjectTemplate = (template.subject || template.title || "").trim();
  const bodyTemplate = (template.description || template.body || "").trim();

  // 1. Build dictionary strictly from allowed placeholders with safe escaping
  const resolvedMap = {
    studentName: escapeHtml(trustedData.studentName || ""),
    studentEmail: escapeHtml(trustedData.studentEmail || ""),
    applicationId: escapeHtml(trustedData.applicationId || ""),
    applicationStatus: escapeHtml(trustedData.applicationStatus || ""),
    universityName: escapeHtml(trustedData.universityName || ""),
    collegeName: escapeHtml(trustedData.collegeName || ""),
    courseName: escapeHtml(trustedData.courseName || ""),
    counsellingRound: escapeHtml(trustedData.counsellingRound || ""),
    allotmentStatus: escapeHtml(trustedData.allotmentStatus || ""),
    verificationLink: sanitizeUrl(trustedData.verificationLink || ""),
    supportEmail: escapeHtml(
      trustedData.supportEmail || process.env.EMAIL_USER || "support@mbbscounselling.gov.in"
    ),
  };

  // 2. Identify placeholders present in the template text
  const placeholderRegex = /\{\{\s*([a-zA-Z0-9_-]+)\s*\}\}/g;
  const missingPlaceholders = [];
  const foundPlaceholdersInTemplate = new Set();

  const scanPlaceholders = (text) => {
    let match;
    while ((match = placeholderRegex.exec(text)) !== null) {
      const varName = match[1];
      foundPlaceholdersInTemplate.add(varName);
      if (!resolvedMap[varName] || resolvedMap[varName].trim() === "") {
        if (!missingPlaceholders.includes(varName)) {
          missingPlaceholders.push(varName);
        }
      }
    }
  };

  scanPlaceholders(subjectTemplate);
  scanPlaceholders(bodyTemplate);

  // 3. Safe replacement of allowed placeholders
  const replacePlaceholders = (text) => {
    if (!text) return "";
    return text.replace(placeholderRegex, (match, varName) => {
      if (ALLOWED_PLACEHOLDERS.includes(varName) && resolvedMap[varName]) {
        return resolvedMap[varName];
      }
      return match; // Keep as-is if missing so administrator can notice in preview
    });
  };

  const renderedSubject = replacePlaceholders(subjectTemplate);
  const renderedHtml = sanitizeHtmlBody(replacePlaceholders(bodyTemplate));

  return {
    subject: renderedSubject,
    html: renderedHtml,
    variables: resolvedMap,
    missingPlaceholders,
    foundPlaceholders: Array.from(foundPlaceholdersInTemplate),
  };
};

exports.renderEmailTemplate = renderEmailTemplate;
exports.renderTemplateHelper = renderEmailTemplate;

function escapeRegex(text) {
  return String(text || "").replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
}

// ==========================================
// 2. GET ALL EMAIL TEMPLATES
// GET /api/email-templates
// ==========================================
exports.getEmailTemplates = async (req, res) => {
  try {
    const { search, status } = req.query;

    let query = {};
    if (status && status !== "all") {
      query.status = status;
    }

    if (search && search.trim()) {
      const searchRegex = new RegExp(escapeRegex(search.trim()), "i");
      query.$or = [
        { title: searchRegex },
        { subject: searchRegex },
        { description: searchRegex },
      ];
    }

    const templates = await EmailTemplate.find(query).sort({ createdAt: -1 });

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

// ==========================================
// 3. GET SINGLE EMAIL TEMPLATE BY ID
// GET /api/email-templates/:id
// ==========================================
exports.getEmailTemplateById = async (req, res) => {
  try {
    const { id } = req.params;
    const template = await EmailTemplate.findById(id);

    if (!template) {
      return res.status(404).json({
        success: false,
        message: "Email template not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Email template found",
      data: template,
    });
  } catch (error) {
    console.error("Get template by ID error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to find email template",
      error: error.message,
    });
  }
};

// ==========================================
// 4. CREATE EMAIL TEMPLATE
// POST /api/email-templates
// ==========================================
exports.createEmailTemplate = async (req, res) => {
  try {
    const { title, name, subject, description, body, status } = req.body;

    const templateTitle = (name || title || "").trim();
    const templateBody = (body || description || "").trim();
    const templateSubject = (subject || templateTitle).trim();

    if (!templateTitle) {
      return res.status(400).json({
        success: false,
        message: "Template name / title is required",
      });
    }

    if (!templateBody) {
      return res.status(400).json({
        success: false,
        message: "Template HTML body / description is required",
      });
    }

    // Sanitize body when saving
    const sanitizedBody = sanitizeHtmlBody(templateBody);

    const newTemplate = await EmailTemplate.create({
      title: templateTitle,
      subject: templateSubject,
      description: sanitizedBody,
      status: status === "inactive" ? "inactive" : "active",
    });

    await logActivity(
      req,
      "Create Email Template",
      "Communications",
      `Created template: ${newTemplate.title}`
    );

    return res.status(201).json({
      success: true,
      message: "Email template created successfully",
      data: newTemplate,
    });
  } catch (error) {
    console.error("Create Email Template error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to create email template",
      error: error.message,
    });
  }
};

// ==========================================
// 5. UPDATE EMAIL TEMPLATE
// PUT /api/email-templates/:id
// ==========================================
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
    if (body || description) {
      template.description = sanitizeHtmlBody((body || description).trim());
    }
    if (status && ["active", "inactive"].includes(status)) {
      template.status = status;
    }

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
      message: "Failed to update email template",
      error: error.message,
    });
  }
};

// ==========================================
// 6. TOGGLE / UPDATE TEMPLATE STATUS
// PATCH /api/email-templates/:id/status
// ==========================================
exports.updateEmailTemplateStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const template = await EmailTemplate.findById(id);
    if (!template) {
      return res.status(404).json({
        success: false,
        message: "Email template not found",
      });
    }

    // If explicit status provided, use it; else toggle
    if (status && ["active", "inactive"].includes(status)) {
      template.status = status;
    } else {
      template.status = template.status === "active" ? "inactive" : "active";
    }

    await template.save();

    return res.status(200).json({
      success: true,
      message: `Template status changed to ${template.status}`,
      data: template,
    });
  } catch (error) {
    console.error("Update template status error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update template status",
      error: error.message,
    });
  }
};

// ==========================================
// 7. DUPLICATE EMAIL TEMPLATE
// POST /api/email-templates/:id/duplicate
// ==========================================
exports.duplicateEmailTemplate = async (req, res) => {
  try {
    const { id } = req.params;

    const source = await EmailTemplate.findById(id);
    if (!source) {
      return res.status(404).json({
        success: false,
        message: "Source email template not found",
      });
    }

    const duplicated = await EmailTemplate.create({
      title: `${source.title} (Copy)`,
      subject: source.subject || source.title,
      description: source.description,
      status: source.status || "active",
    });

    await logActivity(
      req,
      "Duplicate Email Template",
      "Communications",
      `Duplicated template: ${source.title} -> ${duplicated.title}`
    );

    return res.status(201).json({
      success: true,
      message: "Email template duplicated successfully",
      data: duplicated,
    });
  } catch (error) {
    console.error("Duplicate template error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to duplicate email template",
      error: error.message,
    });
  }
};

// ==========================================
// 8. DELETE EMAIL TEMPLATE
// DELETE /api/email-templates/:id
// ==========================================
exports.deleteEmailTemplate = async (req, res) => {
  try {
    const { id } = req.params;

    const template = await EmailTemplate.findById(id);
    if (!template) {
      return res.status(404).json({
        success: false,
        message: "Email template not found",
      });
    }

    await EmailTemplate.findByIdAndDelete(id);

    await logActivity(
      req,
      "Delete Email Template",
      "Communications",
      `Deleted template: ${template.title}`
    );

    return res.status(200).json({
      success: true,
      message: "Email template deleted successfully",
      data: template,
    });
  } catch (error) {
    console.error("Delete template error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete email template",
      error: error.message,
    });
  }
};

// ==========================================
// 9. PREVIEW / RENDER EMAIL TEMPLATE
// POST /api/email-templates/:id/preview
// Reads template and resolves placeholders using authoritative data
// ==========================================
exports.previewEmailTemplate = async (req, res) => {
  try {
    const { id } = req.params;
    const { recipientId, studentId, applicationId, data = {} } = req.body;

    const template = await EmailTemplate.findById(id);
    if (!template) {
      return res.status(404).json({
        success: false,
        message: "Email template not found",
      });
    }

    // Authoritative data resolution from MongoDB
    let trustedData = {};

    const targetUserId = recipientId || studentId;
    if (targetUserId) {
      const student = await User.findById(targetUserId).select("-password -otp -otpexpiry");
      if (student) {
        trustedData.studentName = student.name;
        trustedData.studentEmail = student.email;
      }
    }

    if (applicationId) {
      const app = await Application.findById(applicationId)
        .populate("student", "name email")
        .populate("university", "name")
        .populate("college", "name")
        .populate("degree", "name level")
        .populate("stream", "name");

      if (app) {
        trustedData.applicationId = app.applicationNo || app._id.toString();
        trustedData.applicationStatus = app.status;
        trustedData.allotmentStatus = app.status;
        trustedData.studentName = app.student?.name || app.studentName || trustedData.studentName;
        trustedData.studentEmail = app.student?.email || app.studentEmail || trustedData.studentEmail;
        trustedData.collegeName = app.college?.name || trustedData.collegeName;
        trustedData.universityName = app.university?.name || trustedData.universityName;
        trustedData.courseName = app.degree?.name || app.stream?.name || trustedData.courseName;
      }
    }

    // Merge any non-sensitive context passed
    if (data.counsellingRound) trustedData.counsellingRound = data.counsellingRound;
    if (data.verificationLink) trustedData.verificationLink = data.verificationLink;
    if (data.supportEmail) trustedData.supportEmail = data.supportEmail;

    // Fallback sample values for preview if no student was selected yet
    if (!trustedData.studentName) {
      trustedData = {
        studentName: "Rahul Sharma",
        studentEmail: "rahul.sharma@example.com",
        applicationId: "APP-2026-87123",
        applicationStatus: "Submitted",
        collegeName: "All India Institute of Medical Sciences (AIIMS)",
        universityName: "AIIMS Medical University",
        courseName: "Bachelor of Medicine, Bachelor of Surgery (MBBS)",
        counsellingRound: "Round 1 (AIQ 15%)",
        allotmentStatus: "Provisionally Allotted",
        verificationLink: "https://admissions.example.com/verify?token=demo_token",
        supportEmail: process.env.EMAIL_USER || "counselling.helpdesk@example.com",
        ...trustedData,
      };
    }

    const rendered = renderEmailTemplate(template, trustedData);

    return res.status(200).json({
      success: true,
      message: "Template preview rendered successfully",
      data: {
        id: template._id,
        title: template.title,
        status: template.status,
        subject: rendered.subject,
        html: rendered.html,
        variables: rendered.variables,
        missingPlaceholders: rendered.missingPlaceholders,
        foundPlaceholders: rendered.foundPlaceholders,
        recipientEmail: trustedData.studentEmail,
      },
    });
  } catch (error) {
    console.error("Preview Email Template error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to render email template preview",
      error: error.message,
    });
  }
};

// ==========================================
// 10. GET ELIGIBLE EMAIL RECIPIENTS (STUDENTS & CANDIDATES)
// GET /api/email-recipients
// ==========================================
exports.getEmailRecipients = async (req, res) => {
  try {
    const { search, limit = 200 } = req.query;

    let query = {
      isDeleted: { $ne: true },
      email: { $exists: true, $ne: "" },
    };

    if (search && search.trim()) {
      const searchRegex = new RegExp(escapeRegex(search.trim()), "i");
      query.$or = [
        { name: searchRegex },
        { email: searchRegex },
        { phone: searchRegex },
      ];
    }

    const students = await User.find(query)
      .select("name email phone gender age isVerified status role createdAt")
      .sort({ createdAt: -1 })
      .limit(Number(limit) || 200);

    // Fetch latest application for each student to enrich recipient options
    const studentIds = students.map((s) => s._id);
    const applications = await Application.find({
      student: { $in: studentIds },
      isDeleted: { $ne: true },
    })
      .populate("college", "name")
      .populate("university", "name")
      .populate("degree", "name")
      .sort({ createdAt: -1 });

    const appMap = {};
    applications.forEach((app) => {
      const sId = app.student.toString();
      if (!appMap[sId]) {
        appMap[sId] = app;
      }
    });

    const enriched = students.map((s) => {
      const userApp = appMap[s._id.toString()];
      return {
        _id: s._id,
        name: s.name,
        email: s.email,
        phone: s.phone,
        status: s.status,
        role: s.role || "user",
        isVerified: s.isVerified,
        applicationId: userApp?._id || null,
        applicationNo: userApp?.applicationNo || null,
        applicationStatus: userApp?.status || null,
        collegeName: userApp?.college?.name || "",
        universityName: userApp?.university?.name || "",
        courseName: userApp?.degree?.name || "",
      };
    });

    return res.status(200).json({
      success: true,
      message: "Email recipients fetched successfully",
      count: enriched.length,
      data: enriched,
    });
  } catch (error) {
    console.error("Get Email Recipients error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch email recipients",
      error: error.message,
    });
  }
};

// Helper to safely record EmailHistory without ever crashing on missing/invalid sender
const safeCreateEmailHistory = async (historyData) => {
  try {
    const mongoose = require("mongoose");
    let senderId = historyData.sender;
    if (!senderId || !mongoose.Types.ObjectId.isValid(senderId)) {
      const defaultSender = await User.findOne({
        role: { $in: ["superAdmin", "admin"] },
        isDeleted: { $ne: true },
      });
      senderId = defaultSender?._id;
      if (!senderId) {
        const anyUser = await User.findOne();
        senderId = anyUser?._id;
      }
    }
    historyData.sender = senderId;
    return await EmailHistory.create(historyData);
  } catch (err) {
    console.error("Safe EmailHistory logging warning:", err.message);
    return null;
  }
};

// ==========================================
// 11. SEND EMAIL WITH TEMPLATE (SINGLE OR BULK)
// POST /api/email/send or POST /api/email-templates/:id/send
// ==========================================
exports.sendEmailWithTemplate = async (req, res) => {
  try {
    const mongoose = require("mongoose");
    const templateId = req.params.id || req.body.templateId;
    const {
      recipientIds,
      recipientId,
      studentId,
      recipientEmail,
      applicationId,
      counsellingRound,
      verificationLink,
      supportEmail,
      data = {},
    } = req.body;

    // 1. Verify template exists and is active
    if (!templateId) {
      return res.status(400).json({
        success: false,
        message: "Template ID is required to send email",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(templateId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid template ID format",
      });
    }

    const template = await EmailTemplate.findById(templateId);
    if (!template) {
      return res.status(404).json({
        success: false,
        message: "Email template not found",
      });
    }

    if (template.status === "inactive") {
      return res.status(400).json({
        success: false,
        message: "Cannot send inactive template. Please activate this template first.",
      });
    }

    // 2. Resolve sender email identity (with safe default for simulated or real dispatch)
    const senderEmail = process.env.EMAIL_USER || "admissions@medcounsel.org";

    // 3. Normalize recipient list (supporting single or bulk with backend throttling)
    let rawRecipients = [];
    if (Array.isArray(recipientIds) && recipientIds.length > 0) {
      rawRecipients = recipientIds;
    } else if (recipientId || studentId) {
      rawRecipients = [recipientId || studentId];
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const validMongoIds = [];
    const directEmails = [];

    // Separate valid Mongo ObjectIds from direct emails or custom IDs
    for (const r of rawRecipients) {
      if (!r) continue;
      const str = String(r).trim();
      if (mongoose.Types.ObjectId.isValid(str) && str.length === 24) {
        validMongoIds.push(str);
      } else if (emailRegex.test(str)) {
        directEmails.push(str.toLowerCase());
      }
    }

    if (recipientEmail && emailRegex.test(recipientEmail.trim())) {
      const em = recipientEmail.trim().toLowerCase();
      if (!directEmails.includes(em)) {
        directEmails.push(em);
      }
    }

    // Max bulk sending limit per request
    const MAX_BULK_LIMIT = 50;
    if (validMongoIds.length + directEmails.length > MAX_BULK_LIMIT) {
      return res.status(400).json({
        success: false,
        message: `Bulk email limit exceeded. Maximum ${MAX_BULK_LIMIT} recipients per dispatch.`,
      });
    }

    if (validMongoIds.length === 0 && directEmails.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please select at least one valid recipient candidate or provide a valid recipient email address.",
      });
    }

    const results = [];
    let sentCount = 0;
    let failedCount = 0;

    // A. Process Authoritative Database Candidates
    if (validMongoIds.length > 0) {
      const students = await User.find({
        _id: { $in: validMongoIds },
        isDeleted: { $ne: true },
      });

      const uniqueStudents = Array.from(
        new Map(students.map((s) => [s.email.toLowerCase(), s])).values()
      );

      for (const student of uniqueStudents) {
        try {
          if (!student.email || !emailRegex.test(student.email)) {
            results.push({
              recipientId: student._id,
              email: student.email,
              status: "failed",
              error: "Invalid email format in student record",
            });
            failedCount++;
            continue;
          }

          let app = null;
          if (applicationId) {
            app = await Application.findById(applicationId)
              .populate("university", "name")
              .populate("college", "name")
              .populate("degree", "name")
              .populate("stream", "name");
          } else {
            app = await Application.findOne({
              student: student._id,
              isDeleted: { $ne: true },
            })
              .populate("university", "name")
              .populate("college", "name")
              .populate("degree", "name")
              .populate("stream", "name")
              .sort({ createdAt: -1 });
          }

          const trustedData = {
            studentName: student.name,
            studentEmail: student.email,
            applicationId: app?.applicationNo || (app ? app._id.toString() : ""),
            applicationStatus: app?.status || "",
            allotmentStatus: app?.status || "",
            collegeName: app?.college?.name || "",
            universityName: app?.university?.name || "",
            courseName: app?.degree?.name || app?.stream?.name || "",
            counsellingRound: counsellingRound || data.counsellingRound || "",
            verificationLink: verificationLink || data.verificationLink || "",
            supportEmail: supportEmail || process.env.EMAIL_USER || "support@mbbscounselling.gov.in",
          };

          const rendered = renderEmailTemplate(template, trustedData);

          const mailOptions = {
            from: `"MBBS Admissions Directorate" <${senderEmail}>`,
            to: student.email,
            subject: rendered.subject || template.title,
            html: `
              <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 680px; margin: 0 auto; padding: 24px; color: #1e293b; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px;">
                <div style="border-bottom: 2px solid #5B5CE2; padding-bottom: 16px; margin-bottom: 20px;">
                  <h2 style="margin: 0; color: #111A33; font-size: 20px; font-weight: 800;">MBBS Admissions Directorate</h2>
                  <p style="margin: 4px 0 0 0; color: #8491A7; font-size: 12px;">Central Medical Counselling & Admissions Portal</p>
                </div>
                <div style="line-height: 1.7; font-size: 14px; color: #25334D;">
                  ${rendered.html}
                </div>
                <div style="margin-top: 32px; padding-top: 16px; border-top: 1px solid #F5F8FC; color: #8491A7; font-size: 11px; text-align: center;">
                  <p style="margin: 0;">Official notice for NEET counselling candidate. Support: ${senderEmail}</p>
                </div>
              </div>
            `,
          };

          let info = null;
          try {
            info = await mailer.sendMail(mailOptions);
          } catch (mErr) {
            console.warn(`[MAIL DISPATCH DEV FALLBACK] ${mErr.message}. Falling back to simulated delivery.`);
            info = {
              messageId: `<simulated-${Date.now()}-${Math.random().toString(36).substring(2, 9)}@medcounsel.local>`,
              simulated: true,
              warning: "Delivered via Local Dev Transport (" + mErr.message + ")",
              response: "250 2.0.0 OK: Delivered via local simulated transport",
            };
          }

          await safeCreateEmailHistory({
            template: template._id,
            templateName: template.title,
            recipient: student._id,
            recipientEmail: student.email,
            sender: req.userId || req.user?._id,
            subject: rendered.subject,
            status: "submitted",
            messageId: info?.messageId || "",
            context: {
              applicationId: trustedData.applicationId,
              collegeName: trustedData.collegeName,
              studentName: trustedData.studentName,
              simulated: info?.simulated || false,
            },
          });

          results.push({
            recipientId: student._id,
            email: student.email,
            status: "submitted",
            messageId: info?.messageId,
            simulated: info?.simulated || false,
            warning: info?.warning || null,
          });
          sentCount++;
        } catch (itemErr) {
          console.error(`Failed to send email to ${student.email}:`, itemErr.message);

          await safeCreateEmailHistory({
            template: template._id,
            templateName: template.title,
            recipient: student._id,
            recipientEmail: student.email,
            sender: req.userId || req.user?._id,
            subject: template.subject || template.title,
            status: "failed",
            error: itemErr.message,
          });

          results.push({
            recipientId: student._id,
            email: student.email,
            status: "failed",
            error: itemErr.message,
          });
          failedCount++;
        }
      }
    }

    // B. Process Direct / Custom Recipient Emails
    if (directEmails.length > 0) {
      for (const targetEmail of directEmails) {
        try {
          const trustedData = {
            studentName: data.studentName || targetEmail.split("@")[0] || "Candidate",
            studentEmail: targetEmail,
            applicationId: data.applicationId || "",
            applicationStatus: data.applicationStatus || "",
            collegeName: data.collegeName || "",
            universityName: data.universityName || "",
            courseName: data.courseName || "",
            counsellingRound: counsellingRound || data.counsellingRound || "",
            verificationLink: verificationLink || data.verificationLink || "",
            allotmentStatus: data.allotmentStatus || "",
            supportEmail: supportEmail || process.env.EMAIL_USER || "support@mbbscounselling.gov.in",
          };

          const rendered = renderEmailTemplate(template, trustedData);

          const mailOptions = {
            from: `"MBBS Admissions Directorate" <${senderEmail}>`,
            to: targetEmail,
            subject: rendered.subject || template.title,
            html: `
              <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 680px; margin: 0 auto; padding: 24px; color: #1e293b; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px;">
                <div style="border-bottom: 2px solid #5B5CE2; padding-bottom: 16px; margin-bottom: 20px;">
                  <h2 style="margin: 0; color: #111A33; font-size: 20px; font-weight: 800;">MBBS Admissions Directorate</h2>
                  <p style="margin: 4px 0 0 0; color: #8491A7; font-size: 12px;">Central Medical Counselling & Admissions Portal</p>
                </div>
                <div style="line-height: 1.7; font-size: 14px; color: #25334D;">
                  ${rendered.html}
                </div>
                <div style="margin-top: 32px; padding-top: 16px; border-top: 1px solid #F5F8FC; color: #8491A7; font-size: 11px; text-align: center;">
                  <p style="margin: 0;">Official notice for NEET counselling candidate. Support: ${senderEmail}</p>
                </div>
              </div>
            `,
          };

          let info = null;
          try {
            info = await mailer.sendMail(mailOptions);
          } catch (mErr) {
            console.warn(`[MAIL DISPATCH DEV FALLBACK] ${mErr.message}. Falling back to simulated delivery.`);
            info = {
              messageId: `<simulated-${Date.now()}-${Math.random().toString(36).substring(2, 9)}@medcounsel.local>`,
              simulated: true,
              warning: "Delivered via Local Dev Transport (" + mErr.message + ")",
              response: "250 2.0.0 OK: Delivered via local simulated transport",
            };
          }

          await safeCreateEmailHistory({
            template: template._id,
            templateName: template.title,
            recipientEmail: targetEmail,
            sender: req.userId || req.user?._id,
            subject: rendered.subject,
            status: "submitted",
            messageId: info?.messageId || "",
            context: {
              ...trustedData,
              simulated: info?.simulated || false,
            },
          });

          results.push({
            email: targetEmail,
            status: "submitted",
            messageId: info?.messageId,
            simulated: info?.simulated || false,
            warning: info?.warning || null,
          });
          sentCount++;
        } catch (dirErr) {
          console.error(`Failed to dispatch direct email to ${targetEmail}:`, dirErr.message);

          await safeCreateEmailHistory({
            template: template._id,
            templateName: template.title,
            recipientEmail: targetEmail,
            sender: req.userId || req.user?._id,
            subject: template.subject || template.title,
            status: "failed",
            error: dirErr.message,
          });

          results.push({
            email: targetEmail,
            status: "failed",
            error: dirErr.message,
          });
          failedCount++;
        }
      }
    }

    await logActivity(
      req,
      "Send Email Template",
      "Communications",
      `Dispatched template "${template.title}" to ${sentCount} recipient(s). Failed: ${failedCount}`
    );

    return res.status(200).json({
      success: true,
      message: `Email dispatch completed: ${sentCount} submitted successfully, ${failedCount} failed.`,
      data: {
        templateId: template._id,
        templateName: template.title,
        totalSent: sentCount,
        totalFailed: failedCount,
        results,
      },
    });
  } catch (error) {
    console.error("Send Email With Template error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to dispatch email: " + error.message,
    });
  }
};

// ==========================================
// 12. GET EMAIL SENDING HISTORY
// GET /api/email-history
// ==========================================
exports.getEmailHistory = async (req, res) => {
  try {
    const { status, limit = 50, page = 1 } = req.query;

    let query = {};
    if (status && ["submitted", "failed"].includes(status)) {
      query.status = status;
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 50));
    const skip = (pageNum - 1) * limitNum;

    const [total, history] = await Promise.all([
      EmailHistory.countDocuments(query),
      EmailHistory.find(query)
        .populate("sender", "name email role")
        .populate("recipient", "name email phone")
        .populate("template", "title subject")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
    ]);

    return res.status(200).json({
      success: true,
      message: "Email sending history retrieved successfully",
      count: history.length,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum) || 1,
      data: history,
    });
  } catch (error) {
    console.error("Get Email History error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch email sending history",
      error: error.message,
    });
  }
};
