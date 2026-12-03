// ==========================================
// MBBS COUNSELLING SYSTEM - BACKEND SERVER
// MVC Architecture: Controller, Model, Routes
// Beginner Friendly, Clean & Modular
// ==========================================

// Handle uncaught exceptions and rejections gracefully to prevent crashes
process.on("uncaughtException", (err) => {
  console.error("Critical: Uncaught Exception:", err);
});
process.on("unhandledRejection", (reason, promise) => {
  console.error("Critical: Unhandled Rejection at:", promise, "reason:", reason);
});

const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
require("dotenv").config(); // Root fallback
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const { initDatabase } = require("./config/seedData");
const allRoutes = require("./routes");

// 1. Initialize Express App
const app = express();
const PORT = process.env.PORT || 5000;

// 2. Configure Middlewares
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json());

// 3. Mount All MVC Routes
app.use(allRoutes);

// 4. Default Health Check Route
app.get("/", (req, res) => {
  return res.json({
    success: true,
    message: "MBBS Counselling Management System API is running smoothly",
    version: "1.0.0",
  });
});

// 5. Connect Database and Start Server
connectDB()
  .then(async () => {
    // Seed default data if database is empty
    await initDatabase();

    // Start automated follow-up overdue detection & reminders job (every 2 minutes)
    try {
      const { processAutomatedReminders } = require("./controllers/followUpController");
      processAutomatedReminders().catch(() => {});
      setInterval(() => {
        processAutomatedReminders().catch(() => {});
      }, 2 * 60 * 1000);
      console.log("Automated follow-up overdue detection & reminder scheduler started.");
    } catch (schedErr) {
      console.error("Scheduler init error:", schedErr.message);
    }

    // Start Express server on dual-stack localhost (IPv4 & IPv6)
    app.listen(PORT, () => {
      console.log(`Server is running smoothly on http://localhost:${PORT} and http://127.0.0.1:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to start server due to DB connection error:", err.message);
  });
