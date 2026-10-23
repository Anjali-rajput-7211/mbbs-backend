const mongoose = require("mongoose");

// ==========================================
// STREAM MODEL
// Replaced according to user-defined schema:
// - name: String (required, trim)
// - slug: String (required, unique, lowercase, trim)
// - code: String (unique, sparse, uppercase, trim)
// - description: String (default: "")
// - icon: String (default: null)
// - image: String (default: null)
// - parentStream: ObjectId ref Stream (default: null)
// - displayOrder: Number (default: 0)
// - status: enum ["active", "inactive"] (default: "active", index: true)
// - createdBy: ObjectId ref User
// ==========================================

const streamSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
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

    icon: {
      type: String,
      default: null,
    },

    image: {
      type: String,
      default: null,
    },

    parentStream: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Stream",
      default: null,
    },

    displayOrder: {
      type: Number,
      default: 0,
    },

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
  {
    timestamps: true,
  }
);

streamSchema.index({
  status: 1,
  displayOrder: 1,
});

// Auto-generate slug before validation if not explicitly provided
streamSchema.pre("validate", function (next) {
  if (!this.slug && this.name) {
    this.slug = this.name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }
  next();
});

const Stream = mongoose.models.Stream || mongoose.model("Stream", streamSchema);

module.exports = Stream;
