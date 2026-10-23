const mongoose = require("mongoose");

// ==========================================
// EMAIL TEMPLATE MODEL (BEGINNER FRIENDLY)
// Stores email templates with Title and Description
// ==========================================

const emailTemplateSchema = new mongoose.Schema(
  {
    // 1. Template Title / Name (e.g., "Registration Welcome", "Document Verified")
    title: {
      type: String,
      required: [true, "Template title is required"],
      trim: true,
    },

    // 2. Email Subject Line
    subject: {
      type: String,
      default: "",
      trim: true,
    },

    // 3. Template Description / Body (e.g., email message or instructions)
    description: {
      type: String,
      required: [true, "Template description is required"],
      trim: true,
    },

    // 4. Status
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
  },
  {
    // Automatically creates createdAt and updatedAt fields
    timestamps: true,
  }
);

// Virtual getters for name and body to support both naming styles
emailTemplateSchema.virtual("name").get(function () {
  return this.title;
});

emailTemplateSchema.virtual("body").get(function () {
  return this.description;
});

emailTemplateSchema.set("toJSON", { virtuals: true });
emailTemplateSchema.set("toObject", { virtuals: true });

// Create Mongoose Model
const EmailTemplate =
  mongoose.models.EmailTemplate ||
  mongoose.model("EmailTemplate", emailTemplateSchema);

module.exports = EmailTemplate;
