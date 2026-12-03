const express = require("express");
const router = express.Router();

const authRoutes = require("./authRoutes");
const userRoutes = require("./userRoutes");
const collegeRoutes = require("./collegeRoutes");
const universityRoutes = require("./universityRoutes");
const roleRoutes = require("./roleRoutes");
const academicRoutes = require("./academicRoutes");
const superAdminRoutes = require("./superAdminRoutes");
const counsellingRoutes = require("./counsellingRoutes");
const emailTemplateRoutes = require("./emailTemplateRoutes");
const applicationRoutes = require("./applicationRoutes");
const contactRoutes = require("./contactRoutes");
const counsellingRequestRoutes = require("./counsellingRequestRoutes");
const counsellingAssignmentRoutes = require("./counsellingAssignmentRoutes");
const appointmentRoutes = require("./appointmentRoutes");
const counsellingManagementRoutes = require("./counsellingManagementRoutes");
const counsellingNoteRoutes = require("./counsellingNoteRoutes");
const followUpRoutes = require("./followUpRoutes");
const counsellingSessionRoutes = require("./counsellingSessionRoutes");
const collegeCourseRoutes = require("./collegeCourseRoutes");
const subscriptionRoutes = require("./subscriptionRoutes");

// ==========================================
// CENTRAL ROUTER MOUNTING (BEGINNER FRIENDLY)
// Mount all feature routes in clean MVC structure
// ==========================================

router.use(authRoutes);
router.use(userRoutes);
router.use(collegeRoutes);
router.use(collegeCourseRoutes);
router.use(universityRoutes);
router.use(roleRoutes);
router.use(academicRoutes);
router.use(applicationRoutes);
router.use(superAdminRoutes);
router.use(counsellingRoutes);
router.use(emailTemplateRoutes);
router.use(contactRoutes);
router.use(counsellingRequestRoutes);
router.use(counsellingAssignmentRoutes);
router.use(appointmentRoutes);
router.use(counsellingManagementRoutes);
router.use(counsellingNoteRoutes);
router.use(subscriptionRoutes);
router.use("/api/follow-ups", followUpRoutes);
router.use("/api/counselling-sessions", counsellingSessionRoutes);

module.exports = router;
