const mongoose = require("mongoose");

// ==========================================
// EMAIL HISTORY MODEL (BEGINNER FRIENDLY)
// Logs email dispatch history without storing sensitive credentials
// ==========================================

const emailHistorySchema = new mongoose.Schema(
  {
    // 1. Template Reference & Snapshot
    template: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "EmailTemplate",
      default: null,
    },
    templateName: {
      type: String,
      default: "",
      trim: true,
    },

    // 2. Recipient Reference & Snapshot
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    recipientEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },

    // 3. Sender Reference (SuperAdmin / Admin who triggered the email)
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // 4. Subject line sent
    subject: {
      type: String,
      required: true,
      trim: true,
    },

    // 5. Delivery Submission Status
    status: {
      type: String,
      enum: ["submitted", "failed"],
      default: "submitted",
    },

    // 6. Provider Message ID from Nodemailer / Gmail
    messageId: {
      type: String,
      default: "",
    },

    // 7. Error message if sending failed
    error: {
      type: String,
      default: "",
    },

    // 8. Safe Non-sensitive Context (e.g. applicationNo, collegeName, studentName)
    context: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

const EmailHistory =
  mongoose.models.EmailHistory ||
  mongoose.model("EmailHistory", emailHistorySchema);

module.exports = EmailHistory;
