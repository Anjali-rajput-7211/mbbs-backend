const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const { verifyToken } = require("../middlewares/authMiddleware");

// ==========================================
// PUBLIC AUTHENTICATION ROUTES
// ==========================================
router.post("/register", authController.register);
router.post("/verify-otp", authController.verifyOtp);
router.post("/resend-otp", authController.resendOtp);
router.post("/login", authController.login);
router.post("/forget", authController.forgotPassword);
router.post("/reset", authController.resetPassword);

// ==========================================
// PORTAL CANONICAL AUTH ROUTES (/api/auth/*)
// ==========================================
router.post("/api/auth/register", authController.apiRegister);
router.post("/api/auth/login", authController.apiLogin);
router.post("/api/auth/create-superadmin", authController.createSuperAdmin);
router.get("/api/auth/me", verifyToken, authController.getMe);
router.post("/api/auth/logout", verifyToken, authController.logout);

// Forgot, Reset Password & OTP aliases
router.post("/api/auth/forget", authController.forgotPassword);
router.post("/api/auth/forgot-password", authController.forgotPassword);
router.post("/api/auth/verify-otp", authController.verifyOtp);
router.post("/api/auth/resend-otp", authController.resendOtp);
router.post("/api/auth/reset", authController.resetPassword);
router.post("/api/auth/reset-password", authController.resetPassword);

module.exports = router;

