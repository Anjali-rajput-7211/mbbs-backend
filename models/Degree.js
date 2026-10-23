const mongoose = require("mongoose");
const { generateSlug, normalizeDegreeLevel } = require("../utils/helpers");

// ==========================================
// DEGREE MODEL
// Stores academic degrees (e.g., MBBS, BDS, MD, MS)
// ==========================================
const degreeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    shortName: {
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

    level: {
      type: String,
      required: true,
      enum: [
        "certificate",
        "diploma",
        "undergraduate",
        "postgraduate",
        "doctoral",
        "postdoctoral",
        "other",
      ],
      index: true,
    },

    degreeType: {
      type: String,
      enum: ["academic", "professional", "vocational", "research", "other"],
      default: "academic",
    },

    defaultDuration: {
      value: {
        type: Number,
        min: 0,
      },

      unit: {
        type: String,
        enum: ["months", "years"],
      },
    },

    description: {
      type: String,
      default: "",
    },

    streams: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Stream",
      },
    ],

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
      index: true,
    },

    displayOrder: {
      type: Number,
      default: 0,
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

degreeSchema.index({
  level: 1,
  status: 1,
});

degreeSchema.virtual("typicalDuration").get(function () {
  if (this.defaultDuration?.value !== undefined) {
    return `${this.defaultDuration.value} ${this.defaultDuration.unit || "Years"}`;
  }
  return "";
});

degreeSchema.virtual("stream").get(function () {
  if (this.streams && this.streams.length > 0) {
    const s = this.streams[0];
    return s?.name || s?.code || s?.shortName || "Medical";
  }
  return "Medical";
});

degreeSchema.pre("validate", function () {
  if (!this.code && this.shortName) {
    this.code = this.shortName.toUpperCase().trim();
  }
  if (this.level) {
    this.level = normalizeDegreeLevel(this.level);
  }
});

degreeSchema.set("toJSON", { virtuals: true });
degreeSchema.set("toObject", { virtuals: true });

const Degree = mongoose.models.Degree || mongoose.model("Degree", degreeSchema);

module.exports = Degree;
