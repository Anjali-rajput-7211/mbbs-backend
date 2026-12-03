const mongoose = require("mongoose");

// ==========================================
// UNIVERSITY MODEL
// Built according to exact defined schema:
// - name: String (required, trim, index)
// - shortName: String (trim)
// - slug: String (unique, lowercase, index)
// - logo: String
// - description: String
// - type: enum ["central", "state", "private", "deemed", "international", "other"]
// - establishedYear: Number
// - recognition: [{ name: String, year: Number }]
// - accreditation: [{ name: String, grade: String, score: String, year: Number }]
// - location: { address, city, state, country, pincode, coordinates: { latitude, longitude } }
// - contact: { email, phone }
// - website: String
// - status: enum ["active", "inactive", "pending"] (default: "pending")
// - isVerified: Boolean (default: false)
// ==========================================

const universitySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },

    shortName: {
      type: String,
      trim: true,
      default: "",
    },

    slug: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      index: true,
    },

    logo: {
      type: String,
      default: "",
    },

    description: {
      type: String,
      default: "",
    },

    type: {
      type: String,
      enum: ["central", "state", "private", "deemed", "international", "other"],
      default: "state",
    },

    establishedYear: {
      type: Number,
      default: null,
    },

    recognition: [
      {
        name: { type: String, trim: true },
        year: { type: Number },
      },
    ],

    accreditation: [
      {
        name: { type: String, trim: true },
        grade: { type: String, trim: true },
        score: { type: String, trim: true },
        year: { type: Number },
      },
    ],

    location: {
      address: { type: String, default: "", trim: true },

      city: {
        type: String,
        index: true,
        default: "",
        trim: true,
      },

      state: {
        type: String,
        index: true,
        default: "",
        trim: true,
      },

      country: {
        type: String,
        default: "India",
        trim: true,
      },

      pincode: { type: String, default: "", trim: true },

      coordinates: {
        latitude: { type: Number, default: null },
        longitude: { type: Number, default: null },
      },
    },

    contact: {
      email: { type: String, default: "", trim: true, lowercase: true },
      phone: { type: String, default: "", trim: true },
    },

    website: {
      type: String,
      default: "",
      trim: true,
    },

    status: {
      type: String,
      enum: ["active", "inactive", "pending"],
      default: "pending",
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    // Soft deletion flags for admin trash management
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

// Pre-save hook: Automatically generate slug if not provided
universitySchema.pre("save", function (next) {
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

const University =
  mongoose.models.University || mongoose.model("University", universitySchema);

module.exports = University;
