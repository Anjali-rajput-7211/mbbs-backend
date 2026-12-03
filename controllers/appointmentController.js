// ==========================================
// APPOINTMENT CONTROLLER (MVC ARCHITECTURE)
// Clean, Modular, Secure & Beginner-Friendly
// Handles Student Counselling Session Scheduling
// ==========================================

const mongoose = require("mongoose");
const Appointment = require("../models/Appointment");
const CounsellingRequest = require("../models/CounsellingRequest");
const CounsellingAssignment = require("../models/CounsellingAssignment");
const CounsellingSession = require("../models/CounsellingSession");
const User = require("../models/User");

// Helper: Ensure parent CounsellingSession (counselling case) exists without altering its lifecycle
const ensureParentSession = async (counsellingRequestId, studentId, counsellorId, bookedById) => {
  let session = await CounsellingSession.findOne({
    counsellingRequest: counsellingRequestId,
    counsellor: counsellorId,
    isDeleted: false,
  });

  if (!session) {
    const year = new Date().getFullYear();
    const count = await CounsellingSession.countDocuments();
    const sessionNumber = `CS-${year}-${String(count + 1).padStart(4, "0")}`;
    const reqDoc = await CounsellingRequest.findById(counsellingRequestId);

    session = await CounsellingSession.create({
      sessionNumber,
      counsellingRequest: counsellingRequestId,
      student: studentId,
      counsellor: counsellorId,
      title: `Counselling Case: ${reqDoc?.requestNumber || "Admissions Guidance"}`,
      status: "active",
      history: [
        {
          action: "case_created",
          performedBy: bookedById,
          performedAt: new Date(),
          details: "Counselling case initialized upon appointment booking",
        },
      ],
    });
  }

  return session;
};

// Helper: Generate unique appointment number
const generateAppointmentNumber = async () => {
  const year = new Date().getFullYear();
  const count = await Appointment.countDocuments();
  return `APT-${year}-${String(count + 1).padStart(4, "0")}`;
};

// ==========================================
// 1. GET ELIGIBLE COUNSELLING REQUESTS FOR BOOKING
// GET /api/appointments/eligible-requests
// Returns student's requests with assigned counsellor info
// ==========================================
exports.getEligibleRequests = async (req, res) => {
  try {
    // 1. Authenticate student
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please sign in.",
      });
    }

    // 2. Find all counselling requests for this student
    const studentRequests = await CounsellingRequest.find({
      student: req.user._id,
      status: { $nin: ["cancelled", "closed"] },
    })
      .select("requestNumber academicYear admissionLevel status counsellingMode preferredStreams preferredCourses createdAt")
      .populate("preferredStreams", "name code")
      .populate("preferredCourses", "name code")
      .sort({ createdAt: -1 });

    if (!studentRequests || studentRequests.length === 0) {
      return res.status(200).json({
        success: true,
        message: "No active counselling requests found.",
        data: [],
      });
    }

    // 3. For each request, find the active CounsellingAssignment to locate assigned counsellor
    const requestIds = studentRequests.map((r) => r._id);
    const activeAssignments = await CounsellingAssignment.find({
      counsellingRequest: { $in: requestIds },
      status: "active",
    }).populate("counsellor", "name email phone role status");

    // Map assignment by counsellingRequest id string
    const assignmentMap = new Map();
    activeAssignments.forEach((assign) => {
      assignmentMap.set(assign.counsellingRequest.toString(), assign);
    });

    // 4. Construct enriched eligible list
    const eligibleList = studentRequests.map((reqDoc) => {
      const activeAssign = assignmentMap.get(reqDoc._id.toString());
      const hasCounsellor = !!(activeAssign && activeAssign.counsellor);

      return {
        _id: reqDoc._id,
        requestNumber: reqDoc.requestNumber,
        academicYear: reqDoc.academicYear,
        admissionLevel: reqDoc.admissionLevel,
        status: reqDoc.status,
        counsellingMode: reqDoc.counsellingMode,
        preferredStreams: reqDoc.preferredStreams,
        preferredCourses: reqDoc.preferredCourses,
        isCounsellorAssigned: hasCounsellor,
        assignedCounsellor: hasCounsellor ? activeAssign.counsellor : null,
        assignmentId: hasCounsellor ? activeAssign._id : null,
      };
    });

    return res.status(200).json({
      success: true,
      message: "Eligible counselling requests fetched successfully",
      count: eligibleList.length,
      data: eligibleList,
    });
  } catch (error) {
    console.error("Get eligible requests error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve eligible counselling requests",
      error: error.message,
    });
  }
};

// ==========================================
// 2. CREATE / BOOK APPOINTMENT
// POST /api/appointments
// Student books session for an assigned request
// ==========================================
exports.createAppointment = async (req, res) => {
  try {
    // 1. Authenticate student
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please sign in.",
      });
    }

    const {
      counsellingRequest: requestId,
      scheduledStart,
      scheduledEnd,
      timezone = "Asia/Kolkata",
      mode,
      meetingLink = "",
      location = "",
    } = req.body;

    // 2. Validate required inputs
    if (!requestId) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid counselling request.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(requestId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid counselling request ID format.",
      });
    }

    if (!scheduledStart || !scheduledEnd) {
      return res.status(400).json({
        success: false,
        message: "Scheduled start time and end time are required.",
      });
    }

    const validModes = ["phone", "video", "in_person", "chat"];
    if (!mode || !validModes.includes(mode)) {
      return res.status(400).json({
        success: false,
        message: `Invalid appointment mode. Allowed modes: ${validModes.join(", ")}`,
      });
    }

    // 3. Validate Date & Time
    const startDate = new Date(scheduledStart);
    const endDate = new Date(scheduledEnd);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid date or time format provided.",
      });
    }

    if (endDate <= startDate) {
      return res.status(400).json({
        success: false,
        message: "Scheduled end time must be later than scheduled start time.",
      });
    }

    const now = new Date();
    // Allow slight 2-minute buffer for immediate booking
    const bufferNow = new Date(now.getTime() - 2 * 60 * 1000);
    if (startDate < bufferNow) {
      return res.status(400).json({
        success: false,
        message: "Cannot book appointments in the past. Please select an upcoming date and time.",
      });
    }

    // 4. Verify Counselling Request exists and belongs to logged-in student
    const foundRequest = await CounsellingRequest.findById(requestId);
    if (!foundRequest) {
      return res.status(404).json({
        success: false,
        message: "Selected counselling request does not exist.",
      });
    }

    if (foundRequest.student.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Access Denied: You can only book appointments for your own counselling requests.",
      });
    }

    // 5. Verify active CounsellingAssignment exists for this request
    const activeAssignment = await CounsellingAssignment.findOne({
      counsellingRequest: foundRequest._id,
      status: "active",
    }).populate("counsellor", "name email phone role status");

    if (!activeAssignment || !activeAssignment.counsellor) {
      return res.status(400).json({
        success: false,
        message: "A counsellor has not been assigned to your request yet.",
      });
    }

    const assignedCounsellorId = activeAssignment.counsellor._id || activeAssignment.counsellor;

    // 6. Prevent overlapping appointments for the same counsellor
    const overlappingAppointment = await Appointment.findOne({
      counsellor: assignedCounsellorId,
      status: { $in: ["scheduled", "confirmed", "in_progress"] },
      scheduledStart: { $lt: endDate },
      scheduledEnd: { $gt: startDate },
    });

    if (overlappingAppointment) {
      return res.status(400).json({
        success: false,
        message: "The counsellor already has an appointment scheduled during this time window. Please select another slot.",
      });
    }

    // Prevent duplicate active appointments for the exact same request & start time
    const duplicateAppointment = await Appointment.findOne({
      counsellingRequest: foundRequest._id,
      status: { $in: ["scheduled", "confirmed"] },
      scheduledStart: startDate,
    });

    if (duplicateAppointment) {
      return res.status(400).json({
        success: false,
        message: "An active appointment is already scheduled for this request at the selected time.",
      });
    }

    // 7. Ensure parent CounsellingSession (counselling case) exists without altering its status
    const parentSession = await ensureParentSession(
      foundRequest._id,
      req.user._id,
      assignedCounsellorId,
      req.user._id
    );

    const appointmentNumber = await generateAppointmentNumber();

    // 8. Create Appointment in MongoDB
    const createdAppointment = await Appointment.create({
      appointmentNumber,
      session: parentSession._id,
      counsellingRequest: foundRequest._id,
      student: req.user._id,
      counsellor: assignedCounsellorId,
      scheduledStart: startDate,
      scheduledEnd: endDate,
      timezone: timezone || "Asia/Kolkata",
      mode,
      meetingLink: mode === "video" ? meetingLink.trim() : "",
      location: mode === "in_person" ? location.trim() : "",
      status: "scheduled",
      bookedBy: req.user._id,
      history: [
        {
          action: "booked",
          performedBy: req.user._id,
          performedAt: new Date(),
          details: `Appointment booked for ${startDate.toLocaleString("en-IN")} (${mode})`,
        },
      ],
    });

    // 8. Populate complete appointment details
    const populatedAppointment = await Appointment.findById(createdAppointment._id)
      .populate({
        path: "counsellingRequest",
        select: "requestNumber academicYear admissionLevel status preferredStreams preferredCourses",
        populate: [
          { path: "preferredStreams", select: "name code" },
          { path: "preferredCourses", select: "name code" },
        ],
      })
      .populate("counsellor", "name email phone role")
      .populate("session", "sessionNumber status title priority startedAt")
      .populate("student", "name email phone");

    return res.status(201).json({
      success: true,
      message: "Appointment booked successfully!",
      data: populatedAppointment,
    });
  } catch (error) {
    console.error("Create appointment error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to book appointment",
      error: error.message,
    });
  }
};

// ==========================================
// 3. GET LOGGED-IN STUDENT'S APPOINTMENTS
// GET /api/appointments/my-appointments
// Returns appointments belonging to student with populates
// ==========================================
exports.getMyAppointments = async (req, res) => {
  try {
    // 1. Authenticate student
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please sign in.",
      });
    }

    const { status, search } = req.query;

    // 2. Build query strictly for this student
    const query = { student: req.user._id };

    if (status && status !== "all") {
      query.status = status;
    }

    // 3. Fetch appointments
    const appointments = await Appointment.find(query)
      .populate({
        path: "counsellingRequest",
        select: "requestNumber academicYear admissionLevel status preferredStreams preferredCourses",
        populate: [
          { path: "preferredStreams", select: "name code" },
          { path: "preferredCourses", select: "name code" },
        ],
      })
      .populate("counsellor", "name email phone role")
      .populate("rescheduledFrom", "scheduledStart scheduledEnd status")
      .sort({ scheduledStart: -1 });

    // Optional search filter by requestNumber or counsellor name
    let filteredList = appointments;
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      filteredList = appointments.filter((appt) => {
        const reqNum = appt.counsellingRequest?.requestNumber?.toLowerCase() || "";
        const cName = appt.counsellor?.name?.toLowerCase() || "";
        const cEmail = appt.counsellor?.email?.toLowerCase() || "";
        return reqNum.includes(q) || cName.includes(q) || cEmail.includes(q);
      });
    }

    // Compute status stats for student dashboard KPI chips
    const stats = {
      total: appointments.length,
      scheduled: appointments.filter((a) => a.status === "scheduled" || a.status === "confirmed").length,
      completed: appointments.filter((a) => a.status === "completed").length,
      cancelled: appointments.filter((a) => a.status === "cancelled").length,
      rescheduled: appointments.filter((a) => a.status === "rescheduled").length,
    };

    return res.status(200).json({
      success: true,
      message: "My appointments retrieved successfully",
      count: filteredList.length,
      stats,
      data: filteredList,
    });
  } catch (error) {
    console.error("Get my appointments error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve appointments",
      error: error.message,
    });
  }
};

// ==========================================
// 4. GET APPOINTMENT BY ID
// GET /api/appointments/:id
// Verifies ownership before returning details
// ==========================================
exports.getAppointmentById = async (req, res) => {
  try {
    // 1. Authenticate user
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please sign in.",
      });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID format.",
      });
    }

    // 2. Fetch appointment with populates
    const appointment = await Appointment.findById(id)
      .populate({
        path: "counsellingRequest",
        select: "requestNumber academicYear admissionLevel status preferredStreams preferredCourses preferredLocations budget",
        populate: [
          { path: "preferredStreams", select: "name code" },
          { path: "preferredCourses", select: "name code" },
        ],
      })
      .populate("counsellor", "name email phone role gender")
      .populate("session", "sessionNumber status title priority startedAt")
      .populate("student", "name email phone")
      .populate("bookedBy", "name email role")
      .populate("rescheduledFrom");

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    // 3. Security: Check if user is the student, counsellor, or authorized staff
    const isStudentOwner = appointment.student?._id?.toString() === req.user._id.toString();
    const isAssignedCounsellor = appointment.counsellor?._id?.toString() === req.user._id.toString();
    const isStaff = req.userRole === "admin" || req.userRole === "superAdmin";

    if (!isStudentOwner && !isAssignedCounsellor && !isStaff) {
      return res.status(403).json({
        success: false,
        message: "Access Denied: You are not authorized to view this appointment.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Appointment details retrieved successfully",
      data: appointment,
    });
  } catch (error) {
    console.error("Get appointment details error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve appointment details",
      error: error.message,
    });
  }
};

// ==========================================
// 5. CANCEL APPOINTMENT
// PATCH /api/appointments/:id/cancel
// Student cancels scheduled appointment with reason
// ==========================================
exports.cancelAppointment = async (req, res) => {
  try {
    // 1. Authenticate user
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please sign in.",
      });
    }

    const { id } = req.params;
    const { cancellationReason = "Cancelled by candidate" } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID format.",
      });
    }

    // 2. Fetch appointment
    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    // 3. Ownership check
    const isStudentOwner = appointment.student.toString() === req.user._id.toString();
    const isStaff = req.userRole === "admin" || req.userRole === "superAdmin";

    if (!isStudentOwner && !isStaff) {
      return res.status(403).json({
        success: false,
        message: "Access Denied: You can only cancel your own appointments.",
      });
    }

    // 4. Validate current status
    if (appointment.status === "completed") {
      return res.status(400).json({
        success: false,
        message: "Completed appointments cannot be cancelled.",
      });
    }

    if (appointment.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "This appointment is already cancelled.",
      });
    }

    // 5. Update appointment (Rule 4: Cancelling appointment does not cancel the counselling case)
    appointment.status = "cancelled";
    appointment.cancellationReason = (cancellationReason || "").trim() || "Cancelled by candidate";
    appointment.cancelledAt = new Date();
    appointment.cancelledBy = req.user._id;
    appointment.history = appointment.history || [];
    appointment.history.push({
      action: "cancelled",
      performedBy: req.user._id,
      performedAt: new Date(),
      details: appointment.cancellationReason,
    });
    await appointment.save();

    const populatedAppointment = await Appointment.findById(appointment._id)
      .populate("counsellingRequest", "requestNumber academicYear admissionLevel status")
      .populate("counsellor", "name email phone");

    return res.status(200).json({
      success: true,
      message: "Appointment cancelled successfully.",
      data: populatedAppointment,
    });
  } catch (error) {
    console.error("Cancel appointment error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to cancel appointment",
      error: error.message,
    });
  }
};

// ==========================================
// 6. RESCHEDULE APPOINTMENT
// PATCH /api/appointments/:id/reschedule
// Marks old appointment as 'rescheduled' & creates new one
// ==========================================
exports.rescheduleAppointment = async (req, res) => {
  try {
    // 1. Authenticate user
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please sign in.",
      });
    }

    const { id } = req.params;
    const {
      scheduledStart,
      scheduledEnd,
      timezone,
      mode,
      meetingLink,
      location,
      rescheduleReason = "",
    } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID format.",
      });
    }

    // 2. Find old appointment
    const oldAppointment = await Appointment.findById(id);
    if (!oldAppointment) {
      return res.status(404).json({
        success: false,
        message: "Original appointment not found.",
      });
    }

    // 3. Ownership check
    const isStudentOwner = oldAppointment.student.toString() === req.user._id.toString();
    const isStaff = req.userRole === "admin" || req.userRole === "superAdmin";

    if (!isStudentOwner && !isStaff) {
      return res.status(403).json({
        success: false,
        message: "Access Denied: You can only reschedule your own appointments.",
      });
    }

    // 4. Validate current status
    if (oldAppointment.status === "completed") {
      return res.status(400).json({
        success: false,
        message: "Completed appointments cannot be rescheduled.",
      });
    }

    if (oldAppointment.status === "rescheduled") {
      return res.status(400).json({
        success: false,
        message: "This appointment has already been rescheduled.",
      });
    }

    // 5. Validate new date and time
    if (!scheduledStart || !scheduledEnd) {
      return res.status(400).json({
        success: false,
        message: "New scheduled start time and end time are required.",
      });
    }

    const newStart = new Date(scheduledStart);
    const newEnd = new Date(scheduledEnd);

    if (isNaN(newStart.getTime()) || isNaN(newEnd.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid new date or time format provided.",
      });
    }

    if (newEnd <= newStart) {
      return res.status(400).json({
        success: false,
        message: "Scheduled end time must be later than scheduled start time.",
      });
    }

    const now = new Date();
    const bufferNow = new Date(now.getTime() - 2 * 60 * 1000);
    if (newStart < bufferNow) {
      return res.status(400).json({
        success: false,
        message: "Cannot reschedule to a past date/time. Please select an upcoming slot.",
      });
    }

    // 6. Verify counsellor is still active or get latest active assignment
    const targetCounsellorId = oldAppointment.counsellor._id || oldAppointment.counsellor;

    // Check for counsellor overlapping appointments (excluding current old appointment)
    const overlappingOnReschedule = await Appointment.findOne({
      _id: { $ne: oldAppointment._id },
      counsellor: targetCounsellorId,
      status: { $in: ["scheduled", "confirmed", "in_progress"] },
      scheduledStart: { $lt: newEnd },
      scheduledEnd: { $gt: newStart },
    });

    if (overlappingOnReschedule) {
      return res.status(400).json({
        success: false,
        message: "The counsellor already has an appointment scheduled during this new time window. Please select another slot.",
      });
    }
    const activeAssignment = await CounsellingAssignment.findOne({
      counsellingRequest: oldAppointment.counsellingRequest,
      status: "active",
    });

    const counsellorId = activeAssignment
      ? activeAssignment.counsellor
      : oldAppointment.counsellor;

    // 7. Update old appointment status to 'rescheduled'
    oldAppointment.status = "rescheduled";
    if (rescheduleReason && rescheduleReason.trim()) {
      oldAppointment.cancellationReason = `Rescheduled: ${rescheduleReason.trim()}`;
    }
    oldAppointment.history = oldAppointment.history || [];
    oldAppointment.history.push({
      action: "rescheduled",
      performedBy: req.user._id,
      performedAt: new Date(),
      details: `Slot moved to ${newStart.toLocaleString("en-IN")}. ${rescheduleReason ? "Reason: " + rescheduleReason : ""}`,
    });
    await oldAppointment.save();

    // 8. Create new appointment referencing old appointment and parent session
    const targetMode = mode || oldAppointment.mode;
    const parentSession = oldAppointment.session
      ? { _id: oldAppointment.session }
      : await ensureParentSession(
          oldAppointment.counsellingRequest,
          oldAppointment.student,
          counsellorId,
          req.user._id
        );

    const newApptNumber = await generateAppointmentNumber();

    const newAppointment = await Appointment.create({
      appointmentNumber: newApptNumber,
      session: parentSession._id,
      counsellingRequest: oldAppointment.counsellingRequest,
      student: oldAppointment.student,
      counsellor: counsellorId,
      scheduledStart: newStart,
      scheduledEnd: newEnd,
      timezone: timezone || oldAppointment.timezone || "Asia/Kolkata",
      mode: targetMode,
      meetingLink: targetMode === "video" ? (meetingLink || oldAppointment.meetingLink || "") : "",
      location: targetMode === "in_person" ? (location || oldAppointment.location || "") : "",
      status: "scheduled",
      bookedBy: req.user._id,
      rescheduledFrom: oldAppointment._id,
      rescheduledReason: rescheduleReason ? rescheduleReason.trim() : "",
      history: [
        {
          action: "rescheduled_booking",
          performedBy: req.user._id,
          performedAt: new Date(),
          details: `Re-booked from earlier slot (${oldAppointment.appointmentNumber || oldAppointment._id})`,
        },
      ],
    });

    // 9. Return populated new appointment
    const populatedNew = await Appointment.findById(newAppointment._id)
      .populate({
        path: "counsellingRequest",
        select: "requestNumber academicYear admissionLevel status preferredStreams preferredCourses",
      })
      .populate("counsellor", "name email phone role")
      .populate("rescheduledFrom", "scheduledStart scheduledEnd status");

    return res.status(201).json({
      success: true,
      message: "Appointment rescheduled successfully!",
      data: populatedNew,
    });
  } catch (error) {
    console.error("Reschedule appointment error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to reschedule appointment",
      error: error.message,
    });
  }
};

