const express = require("express");
const router = express.Router();
const contactController = require("../controllers/contactController");
const { verifyToken, requirePermission } = require("../middlewares/authMiddleware");

// ==========================================
// 1. PUBLIC CONTACT SUBMISSION ROUTES
// POST /api/contacts, /api/contact, /contact
// ==========================================
router.post("/contacts", contactController.submitContactMessage);
router.post("/api/contacts", contactController.submitContactMessage);
router.post("/contact", contactController.submitContactMessage);
router.post("/api/contact", contactController.submitContactMessage);

// ==========================================
// 2. PROTECTED ADMIN CONTACT MANAGEMENT ROUTES
// Requires authenticated SuperAdmin or Admin with 'view_contacts' permission
// ==========================================

// List contact submissions with pagination, search, and status filter
router.get("/contacts", verifyToken, requirePermission("view_contacts"), contactController.getAllContactMessages);
router.get("/api/contacts", verifyToken, requirePermission("view_contacts"), contactController.getAllContactMessages);
router.get("/contact", verifyToken, requirePermission("view_contacts"), contactController.getAllContactMessages);
router.get("/api/contact", verifyToken, requirePermission("view_contacts"), contactController.getAllContactMessages);

// Get single contact submission details by ID
router.get("/contacts/:id", verifyToken, requirePermission("view_contacts"), contactController.getContactById);
router.get("/api/contacts/:id", verifyToken, requirePermission("view_contacts"), contactController.getContactById);
router.get("/contact/:id", verifyToken, requirePermission("view_contacts"), contactController.getContactById);
router.get("/api/contact/:id", verifyToken, requirePermission("view_contacts"), contactController.getContactById);

// Update status of a contact submission
router.patch("/contacts/:id/status", verifyToken, requirePermission("view_contacts"), contactController.updateContactStatus);
router.patch("/api/contacts/:id/status", verifyToken, requirePermission("view_contacts"), contactController.updateContactStatus);

// Delete contact submission
router.delete("/contacts/:id", verifyToken, requirePermission("view_contacts"), contactController.deleteContactMessage);
router.delete("/api/contacts/:id", verifyToken, requirePermission("view_contacts"), contactController.deleteContactMessage);

module.exports = router;
