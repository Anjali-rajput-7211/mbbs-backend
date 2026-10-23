const mongoose = require("mongoose");
const { generateSlug } = require("../utils/helpers");

// ==========================================
// SPECIALIZATION MODEL
// Stores course specializations (e.g., Surgery, Pediatrics)
// ==========================================
const specializationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    slug: {
      type: String,
      default: "",
    },

    code: {
      type: String,
      unique: true,
      sparse: true,
      uppercase: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
    },

    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
      index: true,
    },

    duration: {
      value: {
        type: Number,
        min: 0,
      },

      unit: {
        type: String,
        enum: ["months", "years"],
      },
    },

    eligibility: {
      minimumPercentage: {
        type: Number,
        min: 0,
        max: 100,
      },

      requiredSubjects: [String],

      requiredQualification: String,
    },

    careerOptions: [
      {
        type: String,
        trim: true,
      },
    ],

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
      index: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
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
  },
  {
    timestamps: true,
  }
);

specializationSchema.index({
  course: 1,
  status: 1,
});

specializationSchema.virtual("applicableCourse").get(function () {
  return this.course?.name || this.course?.code || "MBBS";
});

specializationSchema.virtual("stream").get(function () {
  return this.course?.stream?.name || this.course?.stream?.code || "Medical";
});

specializationSchema.virtual("degreeLevel").get(function () {
  return (
    this.course?.degree?.shortName ||
    this.course?.degree?.level ||
    "Postgraduate (PG)"
  );
});

specializationSchema.virtual("durationText").get(function () {
  if (this.duration?.value !== undefined) {
    return `${this.duration.value} ${this.duration.unit || "Years"}`;
  }
  return "";
});

specializationSchema.virtual("careerScope").get(function () {
  if (Array.isArray(this.careerOptions) && this.careerOptions.length > 0) {
    return this.careerOptions.join(", ");
  }
  return "";
});

specializationSchema.pre("validate", function () {
  if (!this.code && this.name) {
    this.code = this.name.toUpperCase().trim().slice(0, 10);
  }
});

specializationSchema.set("toJSON", { virtuals: true });
specializationSchema.set("toObject", { virtuals: true });

const Specialization =
  mongoose.models.Specialization ||
  mongoose.model("Specialization", specializationSchema);

module.exports = Specialization;
