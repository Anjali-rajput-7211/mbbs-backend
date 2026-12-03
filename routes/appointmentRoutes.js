// ==========================================
// APPOINTMENT ROUTES (MVC ARCHITECTURE)
// Clean, Modular & Protected Routes
// Handles Student Counselling Session Booking
// ==========================================

const express = require("express");
const router = express.Router();
const appointmentController = require("../controllers/appointmentController");
const { verifyToken } = require("../middlewares/authMiddleware");

// 1. Get Eligible Counselling Requests for Booking
// GET /api/appointments/eligible-requests
router.get(
  "/api/appointments/eligible-requests",
  verifyToken,
  appointmentController.getEligibleRequests
);

// 2. Get Logged-in Student's Appointments
// GET /api/appointments/my-appointments
router.get(
  "/api/appointments/my-appointments",
  verifyToken,
  appointmentController.getMyAppointments
);

// 3. Get Single Appointment Details by ID
// GET /api/appointments/:id
router.get(
  "/api/appointments/:id",
  verifyToken,
  appointmentController.getAppointmentById
);

// 4. Create / Book Appointment
// POST /api/appointments
router.post(
  "/api/appointments",
  verifyToken,
  appointmentController.createAppointment
);

// 5. Cancel Appointment
// PATCH /api/appointments/:id/cancel
router.patch(
  "/api/appointments/:id/cancel",
  verifyToken,
  appointmentController.cancelAppointment
);

// 6. Reschedule Appointment
// PATCH /api/appointments/:id/reschedule
router.patch(
  "/api/appointments/:id/reschedule",
  verifyToken,
  appointmentController.rescheduleAppointment
);

module.exports = router;

