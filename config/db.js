const mongoose = require("mongoose");

// ==========================================
// MONGODB CONNECTION SETUP
// Beginner friendly connection handler
// ==========================================
const connectDB = async () => {
  try {
    const MONGO_URI =
      process.env.MONGOURL || "mongodb://127.0.0.1:27017/MBBS_counselling";
    await mongoose.connect(MONGO_URI);
    console.log("Database connected successfully!");
  } catch (err) {
    console.error("Database connection error:", err.message);
    process.exit(1);
  }
};

module.exports = connectDB;
