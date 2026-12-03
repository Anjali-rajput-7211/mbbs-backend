const mongoose = require("mongoose");

// ==========================================
// COLLEGE MODEL
// Replaced strictly according to user-defined schema:
// - name: String (required, index)
// - slug: String (unique)
// - logo: String
// - description: String
// - university: ObjectId ref University
// - collegeType: enum ["government", "private", "deemed", "autonomous", "public"]
// - ownership: String
// - establishedYear: Number
// - location: { address, city, state, country, pincode, coordinates: { latitude, longitude } }
// - website: String
// - contact: { email, phone }
// - accreditation: [{ name, grade, year }]
// - ranking: [{ organization, rank, year }]
// - isVerified: Boolean (default: false)
// - status: enum ["active", "inactive", "pending"] (default: "pending")
// ==========================================

const collegeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      index: true,
      trim: true,
    },

    slug: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
    },

    logo: {
      type: String,
      default: "",
    },

    description: {
      type: String,
      default: "",
    },

    university: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "University",
      default: null,
    },

    collegeType: {
      type: String,
      enum: ["government", "private", "deemed", "autonomous", "public"],
      default: "government",
    },

    ownership: {
      type: String,
      default: "",
      trim: true,
    },

    establishedYear: {
      type: Number,
      default: null,
    },

    location: {
      address: { type: String, default: "", trim: true },
      city: { type: String, default: "", trim: true },
      state: { type: String, default: "", trim: true },
      country: { type: String, default: "India", trim: true },
      pincode: { type: String, default: "", trim: true },

      coordinates: {
        latitude: { type: Number, default: null },
        longitude: { type: Number, default: null },
      },
    },

    website: {
      type: String,
      default: "",
      trim: true,
    },

    contact: {
      email: { type: String, default: "", trim: true, lowercase: true },
      phone: { type: String, default: "", trim: true },
    },

    accreditation: [
      {
        name: { type: String, trim: true },
        grade: { type: String, trim: true },
        year: { type: Number },
      },
    ],

    ranking: [
      {
        organization: { type: String, trim: true },
        rank: { type: Number },
        year: { type: Number },
      },
    ],

    rating: {
      average: {
        type: Number,
        default: 0,
      },
      count: {
        type: Number,
        default: 0,
      },
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    status: {
      type: String,
      enum: ["active", "inactive", "pending"],
      default: "pending",
    },

    // Soft deletion flags for admin dashboard management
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
  { timestamps: true }
);

// Pre-save hook to generate slug if empty
collegeSchema.pre("save", function (next) {
  if (!this.slug && this.name) {
    this.slug = this.name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }
  if (typeof next === "function") {
    next();
  }
});

const College =
  mongoose.models.College || mongoose.model("College", collegeSchema);

module.exports = College;
