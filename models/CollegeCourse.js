const mongoose = require("mongoose");

// ==========================================
// COLLEGE COURSE MANAGEMENT MODEL
// Maps courses and optional specializations offered by colleges
// Source of truth schema provided with validation & indexing
// ==========================================

const collegeCourseSchema = new mongoose.Schema(
  {
    college: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "College",
      required: [true, "College is required"],
      index: true,
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: [true, "Course is required"],
      index: true,
    },
    stream: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Stream",
      default: null,
      index: true,
    },
    specialization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Specialization",
      default: null,
      index: true,
    },
    duration: {
      type: Number,
      default: 5,
      min: [0, "Duration must be greater than or equal to 0"],
    },
    totalSeats: {
      type: Number,
      default: 0,
      min: [0, "Total seats must be 0 or greater"],
    },
    availableSeats: {
      type: Number,
      default: 0,
      min: [0, "Available seats must be 0 or greater"],
      validate: {
        validator: function (val) {
          // availableSeats cannot exceed totalSeats
          const total = typeof this.totalSeats === "number" ? this.totalSeats : (this._update?.$set?.totalSeats ?? this.totalSeats);
          if (typeof total === "number" && total >= 0) {
            return val <= total;
          }
          return true;
        },
        message: "Available seats cannot exceed total seats",
      },
    },
    mode: {
      type: String,
      enum: {
        values: ["online", "offline", "hybrid"],
        message: "Mode must be one of: online, offline, hybrid",
      },
      default: "offline",
    },
    admissionOpen: {
      type: Boolean,
      default: true,
    },
    applicationDeadline: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: {
        values: ["active", "inactive"],
        message: "Status must be either active or inactive",
      },
      default: "active",
      index: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound queries optimization
collegeCourseSchema.index({ college: 1, course: 1, isDeleted: 1 });
collegeCourseSchema.index({ college: 1, status: 1, isDeleted: 1 });
collegeCourseSchema.index({ course: 1, status: 1, isDeleted: 1 });
collegeCourseSchema.index({ admissionOpen: 1, isDeleted: 1 });

const CollegeCourse =
  mongoose.models.CollegeCourse ||
  mongoose.model("CollegeCourse", collegeCourseSchema);

module.exports = CollegeCourse;
