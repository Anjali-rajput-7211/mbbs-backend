const mongoose = require("mongoose");

// ==========================================
// PREMIUM PLAN MODEL
// Configurable subscription plans for counselling results & premium features
// Managed exclusively by SuperAdmin
// ==========================================
const premiumPlanSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    code: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: "INR",
      uppercase: true,
    },
    durationDays: {
      type: Number,
      required: true,
      min: 1,
      default: 30,
    },
    features: [
      {
        type: String,
        trim: true,
      },
    ],
    badge: {
      type: String,
      default: "",
      trim: true,
    },
    isRecommended: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
      index: true,
    },
    tierLevel: {
      type: Number,
      default: 1, // 1: Basic, 2: Premium, 3: Premium Plus
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

premiumPlanSchema.index({ status: 1, sortOrder: 1 });

module.exports = mongoose.model("PremiumPlan", premiumPlanSchema);
