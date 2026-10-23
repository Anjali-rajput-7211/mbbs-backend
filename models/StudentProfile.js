const mongoose = require("mongoose");

// ==========================================
// STUDENT PROFILE MODEL
// Built according to exact defined schema:
// user (FK), dob, gender, city, state, country,
// academicDetails (tenth, twelfth, graduation),
// entranceExams ([exam FK, score, percentile, rank, year]),
// preferredLocations ([String]),
// preferredCourses ([Course FK]),
// budget ({ min, max })
// ==========================================
const studentProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      unique: true,
      required: true,
    },

    dob: {
      type: Date,
      default: null,
    },

    gender: {
      type: String,
      enum: ["male", "female", "other"],
      default: "male",
    },

    city: {
      type: String,
      default: "",
      trim: true,
    },

    state: {
      type: String,
      default: "",
      trim: true,
    },

    country: {
      type: String,
      default: "India",
      trim: true,
    },

    academicDetails: {
      tenth: {
        board: { type: String, default: "" },
        percentage: { type: Number, default: null },
        passingYear: { type: Number, default: null },
      },

      twelfth: {
        board: { type: String, default: "" },
        percentage: { type: Number, default: null },
        passingYear: { type: Number, default: null },
        stream: { type: String, default: "" },
      },

      graduation: {
        college: { type: String, default: "" },
        course: { type: String, default: "" },
        percentage: { type: Number, default: null },
        passingYear: { type: Number, default: null },
      },
    },

    entranceExams: [
      {
        exam: {
          type: String,
          default: "NEET UG",
        },
        score: { type: Number, default: 0 },
        percentile: { type: Number, default: 0 },
        rank: { type: Number, default: 0 },
        year: { type: Number, default: 2026 },
      },
    ],

    preferredLocations: [
      {
        type: String,
        trim: true,
      },
    ],

    preferredCourses: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Course",
      },
    ],

    budget: {
      min: { type: Number, default: 0 },
      max: { type: Number, default: 0 },
    },

    // Optional application tracking helper fields
    applicationNo: {
      type: String,
      default: "",
    },
    applicationStatus: {
      type: String,
      default: "submitted",
    },
    choices: [
      {
        preferenceOrder: Number,
        collegeName: String,
        courseName: String,
        quota: String,
      },
    ],
  },
  { timestamps: true }
);

studentProfileSchema.set("toJSON", { virtuals: true });
studentProfileSchema.set("toObject", { virtuals: true });

const StudentProfile =
  mongoose.models.StudentProfile ||
  mongoose.model("StudentProfile", studentProfileSchema);

module.exports = StudentProfile;
