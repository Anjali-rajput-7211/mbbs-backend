const mongoose = require("mongoose");

// ==========================================
// APPOINTMENT MODEL
// Represents an individual scheduled consultation meeting.
// Responsibilities:
// - Book appointments with date and time slot
// - Manage consultation modes (video, phone, in-person, chat)
// - Generate and store meeting links / room connection
// - Confirm, cancel, and reschedule meetings
// - Track attendance and meeting completion
// - Prevent overlapping counsellor / student consultations
// ==========================================
const appointmentSchema = new mongoose.Schema(
  {
    appointmentNumber: {
      type: String,
      unique: true,
      sparse: true,
    },

    // Reference to parent CounsellingSession (counselling case)
    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CounsellingSession",
      index: true,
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
      default: "1-on-1 Counselling Appointment",
      trim: true,
    },

    scheduledStart: {
      type: Date,
      required: true,
      index: true,
    },

    scheduledEnd: {
      type: Date,
      required: true,
      index: true,
    },

    timezone: {
      type: String,
      default: "Asia/Kolkata",
    },

    mode: {
      type: String,
      enum: ["phone", "video", "in_person", "chat"],
      required: true,
    },

    meetingLink: {
      type: String,
      trim: true,
      default: "",
    },

    location: {
      type: String,
      trim: true,
      default: "",
    },

    status: {
      type: String,
      enum: [
        "scheduled",
        "confirmed",
        "in_progress",
        "completed",
        "cancelled",
        "rescheduled",
        "no_show",
      ],
      default: "scheduled",
      index: true,
    },

    bookedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    attendance: {
      studentAttended: {
        type: Boolean,
        default: null,
      },
      counsellorAttended: {
        type: Boolean,
        default: null,
      },
      markedAt: Date,
      markedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    },

    cancellationReason: {
      type: String,
      trim: true,
      default: "",
    },

    cancelledAt: Date,
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    rescheduledFrom: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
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

    reminderSentAt: Date,

    completedAt: Date,

    outcome: {
      type: String,
      trim: true,
      default: "",
    },

    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  { timestamps: true }
);

// Indexes for conflict checking and query performance
appointmentSchema.index({ counsellor: 1, scheduledStart: 1, scheduledEnd: 1, status: 1 });
appointmentSchema.index({ student: 1, scheduledStart: 1, status: 1 });
appointmentSchema.index({ session: 1, scheduledStart: 1 });

module.exports = mongoose.model("Appointment", appointmentSchema);
