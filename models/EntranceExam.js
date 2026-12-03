const mongoose = require("mongoose");

// ==========================================
// ENTRANCE EXAM MODEL
// Standard medical entrance exams (NEET UG, NEET PG, INI-CET, etc.)
// ==========================================
const entranceExamSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    code: {
      type: String,
      trim: true,
      uppercase: true,
    },
    admissionLevel: {
      type: String,
      enum: ["UG", "PG", "Diploma", "Doctorate", "Other"],
      default: "UG",
    },
    conductingBody: {
      type: String,
      trim: true,
      default: "NTA",
    },
    maxScore: {
      type: Number,
      default: 720,
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
    description: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("EntranceExam", entranceExamSchema);

