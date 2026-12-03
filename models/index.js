// ==========================================
// MODELS EXPORT INDEX
// Beginner-friendly central export for all Mongoose models
// ==========================================

const User = require("./User");
const College = require("./College");
const University = require("./University");
const Role = require("./Role");
const Stream = require("./Stream");
const Degree = require("./Degree");
const Course = require("./Course");
const Specialization = require("./Specialization");
const StudentProfile = require("./StudentProfile");
const EmailTemplate = require("./EmailTemplate");
const Application = require("./Application");
const ContactMessage = require("./ContactMessage");
const EmailHistory = require("./EmailHistory");
const CounsellingRequest = require("./CounsellingRequest");
const EntranceExam = require("./EntranceExam");
const CounsellingAssignment = require("./CounsellingAssignment");
const Appointment = require("./Appointment");
const CounsellingSession = require("./CounsellingSession");
const CounsellingNote = require("./CounsellingNote");
const FollowUp = require("./FollowUp");
const CollegeCourse = require("./CollegeCourse");
const PremiumPlan = require("./PremiumPlan");
const Payment = require("./Payment");
const Subscription = require("./Subscription");

module.exports = {
  User,
  College,
  University,
  Role,
  Stream,
  Degree,
  Course,
  Specialization,
  CollegeCourse,
  StudentProfile,
  Application,
  EmailTemplate,
  ContactMessage,
  Contact: ContactMessage,
  EmailHistory,
  CounsellingRequest,
  EntranceExam,
  CounsellingAssignment,
  Appointment,
  CounsellingSession,
  CounsellingNote,
  FollowUp,
  PremiumPlan,
  Payment,
  Subscription,
};
