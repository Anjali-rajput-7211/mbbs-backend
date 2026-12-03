const mongoose = require("mongoose");

// ==========================================
// SUBSCRIPTION MODEL
// Tracks candidate active & historical entitlements
// Determines access to locked counselling results & recommendation dossier
// ==========================================
const subscriptionSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    plan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PremiumPlan",
      required: true,
      index: true,
    },
    counsellingRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CounsellingRequest",
      default: null,
      index: true,
    },
    payment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Payment",
      required: true,
      index: true,
    },
    startDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    expiryDate: {
      type: Date,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["active", "expired", "cancelled"],
      default: "active",
      index: true,
    },
    tierLevel: {
      type: Number,
      default: 1, // 1: Basic, 2: Premium, 3: Premium Plus
    },
    autoRenew: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

subscriptionSchema.index({ student: 1, status: 1, expiryDate: -1 });

module.exports = mongoose.model("Subscription", subscriptionSchema);
