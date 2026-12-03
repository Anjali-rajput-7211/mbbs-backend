const mongoose = require("mongoose");

// ==========================================
// COUNSELLING SESSION MODEL (COUNSELLING CASE)
// Represents the overall counselling case/engagement between
// a student and their assigned admissions counsellor.
// Responsibilities:
// - Track counselling case lifecycle (active, in_progress, on_hold, completed, closed)
// - Associate student, counselling request, and counsellor
// - Link all child appointments, notes, and follow-ups
// - Maintain chronological case history and outcome records
// ==========================================
const counsellingSessionSchema = new mongoose.Schema(
  {
    sessionNumber: {
      type: String,
      unique: true,
      sparse: true,
    },

    counsellingRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CounsellingRequest",
      required: true,
      index: true,
    },

    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    counsellor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    title: {
      type: String,
      default: "MBBS Counselling Case",
      trim: true,
    },

    description: {
      type: String,
      trim: true,
      default: "",
    },

    // Overall case lifecycle status
    status: {
      type: String,
      enum: [
        "active",
        "in_progress",
        "on_hold",
        "completed",
        "closed",
        "cancelled",
      ],
      default: "active",
      index: true,
    },

    priority: {
      type: String,
      enum: ["low", "normal", "high", "urgent"],
      default: "normal",
      index: true,
    },

    startedAt: {
      type: Date,
    },

    completedAt: {
      type: Date,
    },

    closedAt: {
      type: Date,
    },

    summary: {
      type: String,
      trim: true,
      default: "",
    },

    outcome: {
      type: String,
      trim: true,
      default: "",
    },

    cancellationReason: {
      type: String,
      trim: true,
      default: "",
    },

    // Chronological case audit history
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

    // Backward compatibility for existing records
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
    },
    mode: {
      type: String,
      enum: ["phone", "video", "in_person", "chat"],
    },
    scheduledStart: Date,
    scheduledEnd: Date,
    meetingLink: String,
    location: String,
    followUpDate: Date,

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

// Virtual for child appointments
counsellingSessionSchema.virtual("appointments", {
  ref: "Appointment",
  localField: "_id",
  foreignField: "session",
});

// Virtual for child notes
counsellingSessionSchema.virtual("notes", {
  ref: "CounsellingNote",
  localField: "_id",
  foreignField: "session",
});

// Virtual for child follow-ups
counsellingSessionSchema.virtual("followUps", {
  ref: "FollowUp",
  localField: "_id",
  foreignField: "session",
});

counsellingSessionSchema.set("toObject", { virtuals: true });
counsellingSessionSchema.set("toJSON", { virtuals: true });

counsellingSessionSchema.index({ student: 1, status: 1 });
counsellingSessionSchema.index({ counsellor: 1, status: 1 });
counsellingSessionSchema.index({ counsellingRequest: 1, counsellor: 1 });

module.exports = mongoose.model("CounsellingSession", counsellingSessionSchema);
