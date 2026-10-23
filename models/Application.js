const mongoose = require("mongoose");

// ==========================================
// APPLICATION MODEL
// Manages student counselling applications linking:
// Student -> University -> College -> Degree -> Stream -> Specialization
// Beginner friendly, clean Mongoose model
// ==========================================

const applicationSchema = new mongoose.Schema(
  {
    // Unique human-readable Application Number (e.g. APP-2026-10023)
    applicationNo: {
      type: String,
      unique: true,
      index: true,
    },

    // 1. Student / User Reference
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Optional reference to detailed student profile
    studentProfile: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StudentProfile",
      default: null,
    },

    // Student snapshot details (for fast search & historical stability)
    studentName: {
      type: String,
      required: true,
      trim: true,
    },

    studentEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },

    studentPhone: {
      type: String,
      default: "",
      trim: true,
    },

    neetRollNumber: {
      type: String,
      default: "",
      trim: true,
    },

    neetScore: {
      type: Number,
      default: 0,
    },

    neetRank: {
      type: Number,
      default: 0,
    },

    category: {
      type: String,
      default: "General",
      trim: true,
    },

    // 2. University Selection
    university: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "University",
      required: true,
      index: true,
    },

    // 3. College Selection
    college: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "College",
      required: true,
      index: true,
    },

    // 4. Degree Selection
    degree: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Degree",
      required: true,
      index: true,
    },

    // 5. Stream Selection
    stream: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Stream",
      required: true,
      index: true,
    },

    // 6. Specialization Selection (Optional depending on degree level)
    specialization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Specialization",
      default: null,
      index: true,
    },

    // Application Status
    status: {
      type: String,
      enum: ["submitted", "under_review", "shortlisted", "approved", "accepted", "rejected", "allotted"],
      default: "submitted",
      index: true,
    },

    // Admin review remarks / notes
    remarks: {
      type: String,
      default: "",
      trim: true,
    },

    // Soft deletion flags
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },

    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Auto-generate unique Application Number before validation if missing
applicationSchema.pre("validate", function () {
  if (!this.applicationNo) {
    const randomPart = Math.floor(100000 + Math.random() * 900000);
    this.applicationNo = `APP-2026-${randomPart}`;
  }
});

const Application =
  mongoose.models.Application || mongoose.model("Application", applicationSchema);

module.exports = Application;
