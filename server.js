// ==========================================
// MBBS COUNSELLING SYSTEM - BACKEND SERVER
// MVC Architecture: Controller, Model, Routes
// Beginner Friendly, Clean & Modular
// ==========================================

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const { initDatabase } = require("./config/seedData");
const allRoutes = require("./routes");

// 1. Initialize Express App
const app = express();
const PORT = process.env.PORT || 5000;

// 2. Configure Middlewares
app.use(cors());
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

    // Start Express server
    app.listen(PORT, () => {
      console.log(`Server is running smoothly on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to start server due to DB connection error:", err.message);
  });
