const mongoose = require("mongoose");

// ==========================================
// COUNSELLING NOTE MODEL (MVC)
// Adheres strictly to project schema specifications
// ==========================================
const counsellingNoteSchema = new mongoose.Schema(
  {
    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CounsellingSession",
      required: true,
      index: true,
    },

    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      index: true,
    },

    counsellingRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CounsellingRequest",
      required: true,
      index: true,
    },

    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    visibility: {
      type: String,
      enum: ["internal", "student_visible"],
      default: "internal",
      index: true,
    },

    category: {
      type: String,
      enum: [
        "academic",
        "budget",
        "preferences",
        "follow_up",
        "general",
      ],
      default: "general",
      index: true,
    },

    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 10000,
    },

    editedAt: {
      type: Date,
      default: null,
    },

    isDeleted: {
      type: Boolean,
      default: false,
    },

    deletedAt: {
      type: Date,
      default: null,
    },

    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

counsellingNoteSchema.index({
  session: 1,
  createdAt: -1,
});

counsellingNoteSchema.index({
  counsellingRequest: 1,
  createdAt: -1,
});

module.exports = mongoose.model("CounsellingNote", counsellingNoteSchema);

