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

module.exports = {
  User,
  College,
  University,
  Role,
  Stream,
  Degree,
  Course,
  Specialization,
  StudentProfile,
  Application,
  EmailTemplate,
};
