const mongoose = require("mongoose");
const { generateSlug } = require("../utils/helpers");

// ==========================================
// COURSE MODEL
// Stores academic courses (e.g., MBBS, BDS)
// ==========================================
const courseSchema = new mongoose.Schema(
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

    stream: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Stream",
      required: true,
      index: true,
    },

    degree: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Degree",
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
        required: true,
      },
    },

    eligibility: {
      minimumPercentage: {
        type: Number,
        min: 0,
        max: 100,
      },

      requiredSubjects: [
        {
          type: String,
          trim: true,
        },
      ],

      requiredQualification: {
        type: String,
        default: "",
      },
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
      index: true,
    },

    seo: {
      title: String,
      description: String,
      keywords: [String],
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    updatedBy: {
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

courseSchema.index({
  stream: 1,
  degree: 1,
  status: 1,
});

courseSchema.virtual("fullName").get(function () {
  return this.name || "";
});

courseSchema.virtual("streamName").get(function () {
  return this.stream?.name || this.stream?.code || "Medical";
});

courseSchema.virtual("degreeLevel").get(function () {
  return (
    this.degree?.shortName ||
    this.degree?.name ||
    this.degree?.level ||
    "Undergraduate (UG)"
  );
});

courseSchema.virtual("durationText").get(function () {
  if (this.duration?.value !== undefined) {
    return `${this.duration.value} ${this.duration.unit || "Years"}`;
  }
  return "";
});

courseSchema.virtual("eligibilityText").get(function () {
  if (this.eligibility?.requiredQualification) {
    return this.eligibility.requiredQualification;
  }
  if (this.eligibility?.minimumPercentage) {
    return `${this.eligibility.minimumPercentage}% min in ${
      this.eligibility.requiredSubjects?.join(", ") || "PCB"
    }`;
  }
  return "";
});

courseSchema.pre("validate", function () {
  if (!this.code && this.name) {
    this.code = this.name.toUpperCase().trim();
  }
});

courseSchema.set("toJSON", { virtuals: true });
courseSchema.set("toObject", { virtuals: true });

const Course = mongoose.models.Course || mongoose.model("Course", courseSchema);

module.exports = Course;
