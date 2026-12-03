const mongoose = require("mongoose");

// ==========================================
// MONGODB CONNECTION SETUP
// Beginner friendly connection handler
// ==========================================
const connectDB = async () => {
  try {
    const MONGO_URI =
      process.env.MONGOURL ||
      process.env.MONGO_URI ||
      process.env.MONGODB_URI ||
      "mongodb://127.0.0.1:27017/MBBS_counselling";

    if (
      (process.env.RENDER || process.env.NODE_ENV === "production") &&
      MONGO_URI.includes("127.0.0.1")
    ) {
      console.error(
        "FATAL: No cloud MongoDB connection string found. Please set MONGOURL (or MONGO_URI) in Render Environment Variables."
      );
      process.exit(1);
    }

    await mongoose.connect(MONGO_URI);
    console.log("Database connected successfully!");
  } catch (err) {
    console.error("Database connection error:", err.message);
    process.exit(1);
  }
};

module.exports = connectDB;
