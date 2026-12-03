const mongoose = require("mongoose");

// ==========================================
// CONTACT MESSAGE MODEL (CANDIDATE HELPDESK)
// For inquiries, grievances and counselling support
// ==========================================

const contactMessageSchema = new mongoose.Schema(
  {
    ticketId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, "Candidate name is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Email address is required"],
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      required: [true, "Phone number is required"],
      trim: true,
    },
    category: {
      type: String,
      default: "General Inquiry",
    },
    subject: {
      type: String,
      trim: true,
      default: "Contact Us Inquiry",
    },
    description: {
      type: String,
      trim: true,
    },
    message: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ["new", "in_progress", "resolved", "closed"],
      default: "new",
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Pre-save hook to ensure both description and message resolve seamlessly
contactMessageSchema.pre("save", function () {
  if (this.description && !this.message) {
    this.message = this.description;
  } else if (this.message && !this.description) {
    this.description = this.message;
  }
  if (!this.subject && this.description) {
    this.subject = this.description.length > 50 
      ? this.description.substring(0, 47) + "..." 
      : this.description;
  }
});

module.exports = mongoose.model("ContactMessage", contactMessageSchema);
