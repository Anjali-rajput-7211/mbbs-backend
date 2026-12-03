const mongoose = require("mongoose");

// ==========================================
// COUNSELLING REQUEST MODEL
// Tracks student admission counselling & guidance requests
// ==========================================
const counsellingRequestSchema = new mongoose.Schema(
  {
    requestNumber: {
      type: String,
      required: true,
      unique: true,
    },

    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    academicYear: {
      type: String,
      required: true,
    },

    admissionLevel: {
      type: String,
      enum: ["UG", "PG", "Diploma", "Doctorate", "Other"],
      required: true,
    },

    preferredStreams: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Stream",
      },
    ],

    preferredCourses: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Course",
      },
    ],

    preferredLocations: [
      {
        city: String,
        state: String,
        country: String,
      },
    ],

    budget: {
      min: { type: Number, min: 0 },
      max: { type: Number, min: 0 },
      currency: { type: String, default: "INR" },
    },

    entranceExams: [
      {
        exam: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "EntranceExam",
        },
        score: Number,
        percentile: Number,
        rank: Number,
        year: Number,
      },
    ],

    counsellingMode: {
      type: String,
      enum: ["phone", "video", "in_person", "chat"],
      default: "phone",
    },

    preferredTime: {
      date: Date,
      timezone: {
        type: String,
        default: "Asia/Kolkata",
      },
    },

    status: {
      type: String,
      enum: [
        "new",
        "approved",
        "assigned",
        "contact_pending",
        "in_progress",
        "recommendations_shared",
        "converted",
        "closed",
        "cancelled",
        "rejected",
      ],
      default: "new",
      index: true,
    },

    source: {
      type: String,
      enum: [
        "website",
        "organic",
        "referral",
        "campaign",
        "college",
        "other",
      ],
      default: "website",
    },

    priority: {
      type: String,
      enum: ["low", "normal", "high"],
      default: "normal",
    },

    closedAt: Date,
    cancellationReason: String,
    rejectionReason: String,
    rejectedAt: Date,
    rejectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    approvedAt: Date,
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    // ==========================================
    // COUNSELLING RECOMMENDATIONS & RESULTS
    // Published by Counsellors/Admins; unlocked only for Premium students
    // ==========================================
    recommendedColleges: [
      {
        college: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "College",
          required: true,
        },
        course: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Course",
        },
        quota: {
          type: String,
          default: "All India Quota (AIQ)",
        },
        remarks: {
          type: String,
          default: "",
        },
        estimatedFee: {
          type: Number,
        },
        matchScore: {
          type: Number,
          default: 90,
        },
      },
    ],
    recommendationsSummary: {
      type: String,
      default: "",
    },
    counsellorRemarks: {
      type: String,
      default: "",
    },
    recommendationsPublished: {
      type: Boolean,
      default: false,
      index: true,
    },
    recommendationsPublishedAt: {
      type: Date,
      default: null,
    },
    recommendationsPublishedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("CounsellingRequest", counsellingRequestSchema);

