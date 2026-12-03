const mongoose = require("mongoose");

// ==========================================
// FOLLOW-UP MODEL
// Manages admissions follow-up tasks, reminders, and candidate actions
// across Admin, Counsellor, and Student panels.
// ==========================================
const followUpSchema = new mongoose.Schema(
  {
    counsellingRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CounsellingRequest",
      required: true,
      index: true,
    },

    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CounsellingSession",
      index: true,
    },

    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      index: true,
    },

    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: "",
    },

    dueAt: {
      type: Date,
      required: true,
      index: true,
    },

    type: {
      type: String,
      enum: ["call", "email", "document", "appointment", "other"],
      default: "call",
      index: true,
    },

    status: {
      type: String,
      enum: ["pending", "completed", "cancelled", "overdue"],
      default: "pending",
      index: true,
    },

    priority: {
      type: String,
      enum: ["low", "normal", "high", "urgent"],
      default: "normal",
      index: true,
    },

    visibility: {
      type: String,
      enum: ["internal", "student_visible"],
      default: "internal",
      index: true,
    },

    completedAt: {
      type: Date,
    },

    outcome: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: "",
    },

    cancellationReason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },

    cancelledAt: {
      type: Date,
    },

    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    rescheduledAt: {
      type: Date,
    },

    rescheduledReason: {
      type: String,
      trim: true,
      default: "",
    },

    history: [
      {
        action: {
          type: String,
          required: true,
        },
        performedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        performedAt: {
          type: Date,
          default: Date.now,
        },
        details: {
          type: String,
          default: "",
        },
      },
    ],

    remindersSent: [
      {
        type: {
          type: String,
          enum: ["upcoming_due", "overdue"],
        },
        sentAt: {
          type: Date,
          default: Date.now,
        },
        notes: String,
      },
    ],

    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for quick dashboard queries & overdue detection
followUpSchema.index({ status: 1, dueAt: 1, isDeleted: 1 });
followUpSchema.index({ student: 1, visibility: 1, isDeleted: 1 });
followUpSchema.index({ assignedTo: 1, status: 1, isDeleted: 1 });

module.exports = mongoose.model("FollowUp", followUpSchema);

