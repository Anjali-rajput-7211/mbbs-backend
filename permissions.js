// ==========================================
// SYSTEM PERMISSIONS CONFIGURATION FILE
// MBBS Counselling System - 9 Core Entities:
// 1. Student
// 2. University
// 3. College
// 4. Degree
// 5. Stream
// 6. Specialization
// 7. Application
// 8. Email Template
// 9. Role & Access Control
// ==========================================

const PERMISSIONS = [
  // 1. Student Permissions
  {
    id: "view_students",
    name: "View Students",
    category: "Student",
    description: "Can view student directory and academic profile details",
  },
  {
    id: "create_students",
    name: "Create Students",
    category: "Student",
    description: "Can register and add new student records",
  },
  {
    id: "edit_students",
    name: "Edit Students",
    category: "Student",
    description: "Can update student details and profile verification",
  },
  {
    id: "delete_students",
    name: "Delete Students",
    category: "Student",
    description: "Can delete student records from the directory",
  },

  // 2. University Permissions
  {
    id: "view_universities",
    name: "View Universities",
    category: "University",
    description: "Can browse universities directory and affiliations",
  },
  {
    id: "create_universities",
    name: "Create Universities",
    category: "University",
    description: "Can add new universities to the system",
  },
  {
    id: "edit_universities",
    name: "Edit Universities",
    category: "University",
    description: "Can update university profile, contact, and recognition",
  },
  {
    id: "delete_universities",
    name: "Delete Universities",
    category: "University",
    description: "Can remove universities from the system",
  },

  // 3. College Permissions
  {
    id: "view_colleges",
    name: "View Colleges",
    category: "College",
    description: "Can browse participating colleges directory",
  },
  {
    id: "create_colleges",
    name: "Create Colleges",
    category: "College",
    description: "Can onboard new medical colleges to the portal",
  },
  {
    id: "edit_colleges",
    name: "Edit Colleges",
    category: "College",
    description: "Can update college details, location, and affiliation",
  },
  {
    id: "delete_colleges",
    name: "Delete Colleges",
    category: "College",
    description: "Can remove colleges from participating list",
  },

  // 4. Degree Permissions
  {
    id: "view_degrees",
    name: "View Degrees",
    category: "Degree",
    description: "Can view academic degree types (MBBS, BDS, MD, MS, etc.)",
  },
  {
    id: "create_degrees",
    name: "Create Degrees",
    category: "Degree",
    description: "Can add new academic degree programs",
  },
  {
    id: "edit_degrees",
    name: "Edit Degrees",
    category: "Degree",
    description: "Can update degree levels, durations, and details",
  },
  {
    id: "delete_degrees",
    name: "Delete Degrees",
    category: "Degree",
    description: "Can remove academic degrees",
  },

  // 4.1 Course Permissions
  {
    id: "view_courses",
    name: "View Courses",
    category: "Course",
    description: "Can view academic courses (MBBS, MD, MS, BDS, etc.)",
  },
  {
    id: "create_courses",
    name: "Create Courses",
    category: "Course",
    description: "Can add new academic course offerings",
  },
  {
    id: "edit_courses",
    name: "Edit Courses",
    category: "Course",
    description: "Can update course curriculum, durations, and eligibility",
  },
  {
    id: "delete_courses",
    name: "Delete Courses",
    category: "Course",
    description: "Can remove academic courses from the catalog",
  },

  // 5. Stream Permissions
  {
    id: "view_streams",
    name: "View Streams",
    category: "Stream",
    description: "Can browse academic medical streams",
  },
  {
    id: "create_streams",
    name: "Create Streams",
    category: "Stream",
    description: "Can create new academic streams",
  },
  {
    id: "edit_streams",
    name: "Edit Streams",
    category: "Stream",
    description: "Can update stream code, descriptions, and hierarchy",
  },
  {
    id: "delete_streams",
    name: "Delete Streams",
    category: "Stream",
    description: "Can remove academic streams",
  },

  // 6. Specialization Permissions
  {
    id: "view_specializations",
    name: "View Specializations",
    category: "Specialization",
    description: "Can view clinical specializations (Cardiology, Neurology, etc.)",
  },
  {
    id: "create_specializations",
    name: "Create Specializations",
    category: "Specialization",
    description: "Can add new clinical specializations",
  },
  {
    id: "edit_specializations",
    name: "Edit Specializations",
    category: "Specialization",
    description: "Can update specialization details and eligibility",
  },
  {
    id: "delete_specializations",
    name: "Delete Specializations",
    category: "Specialization",
    description: "Can remove clinical specializations",
  },

  // 7. Application Permissions
  {
    id: "view_applications",
    name: "View Applications",
    category: "Application",
    description: "Can view student counselling applications and details",
  },
  {
    id: "create_applications",
    name: "Create Applications",
    category: "Application",
    description: "Can submit applications on behalf of students",
  },
  {
    id: "edit_applications",
    name: "Edit Applications",
    category: "Application",
    description: "Can update application status (approve, reject, review)",
  },
  {
    id: "delete_applications",
    name: "Delete Applications",
    category: "Application",
    description: "Can cancel or remove student applications",
  },

  // 8. Email Template Permissions
  {
    id: "view_email_templates",
    name: "View Email Templates",
    category: "Email Template",
    description: "Can view communications and notification email templates",
  },
  {
    id: "create_email_templates",
    name: "Create Email Templates",
    category: "Email Template",
    description: "Can design new reusable email templates",
  },
  {
    id: "edit_email_templates",
    name: "Edit Email Templates",
    category: "Email Template",
    description: "Can update template subject, body, and status",
  },
  {
    id: "delete_email_templates",
    name: "Delete Email Templates",
    category: "Email Template",
    description: "Can delete email templates from the system",
  },

  // 9. Role Management Permissions
  {
    id: "view_roles",
    name: "View Roles",
    category: "Role",
    description: "Can view administrative roles and assigned permissions",
  },
  {
    id: "create_roles",
    name: "Create Roles",
    category: "Role",
    description: "Can create custom administrative roles with permissions",
  },
  {
    id: "edit_roles",
    name: "Edit Roles",
    category: "Role",
    description: "Can modify role definitions and permission sets",
  },
  {
    id: "delete_roles",
    name: "Delete Roles",
    category: "Role",
    description: "Can delete custom administrative roles",
  },
];

module.exports = PERMISSIONS;
