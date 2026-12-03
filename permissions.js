// ==========================================
// SYSTEM PERMISSIONS CONFIGURATION FILE
// MBBS Counselling System - Strict Dynamic RBAC
// Modules:
// 1. Dashboard
// 2. Students
// 3. Universities
// 4. Colleges
// 5. Courses
// 6. Streams
// 7. Counselling Requests
// 8. Email Templates
// 9. Contact Messages
// 10. Reports
// 11. Role Management (SuperAdmin Only)
// ==========================================

const PERMISSIONS = [
  // 1. Dashboard
  {
    id: "dashboard.view",
    name: "View Dashboard",
    category: "Dashboard",
    description: "Can access the main administrative dashboard overview",
  },
  {
    id: "dashboard.statistics.view",
    name: "View Dashboard Statistics",
    category: "Dashboard",
    description: "Can view admissions metrics, candidate figures, and KPI counters",
  },

  // 2. Students
  {
    id: "students.view",
    name: "View Students",
    category: "Students",
    description: "Can view student directory and academic profile listings",
  },
  {
    id: "students.viewDetails",
    name: "View Student Details",
    category: "Students",
    description: "Can view full student dossier, NEET scores, and verification status",
  },
  {
    id: "students.create",
    name: "Create Students",
    category: "Students",
    description: "Can enroll and register new student candidate records",
  },
  {
    id: "students.edit",
    name: "Edit Students",
    category: "Students",
    description: "Can update student candidate records and verify documents",
  },
  {
    id: "students.delete",
    name: "Delete Students",
    category: "Students",
    description: "Can delete or archive student candidate records",
  },

  // 3. Universities
  {
    id: "universities.view",
    name: "View Universities",
    category: "Universities",
    description: "Can browse universities directory and state affiliations",
  },
  {
    id: "universities.viewDetails",
    name: "View University Details",
    category: "Universities",
    description: "Can inspect full university profile and college hierarchy",
  },
  {
    id: "universities.create",
    name: "Create Universities",
    category: "Universities",
    description: "Can onboard and add new recognized universities",
  },
  {
    id: "universities.edit",
    name: "Edit Universities",
    category: "Universities",
    description: "Can update university profile, accreditation, and address",
  },
  {
    id: "universities.delete",
    name: "Delete Universities",
    category: "Universities",
    description: "Can remove universities from the admissions catalog",
  },

  // 4. Colleges
  {
    id: "colleges.view",
    name: "View Colleges",
    category: "Colleges",
    description: "Can browse participating medical colleges directory",
  },
  {
    id: "colleges.viewDetails",
    name: "View College Details",
    category: "Colleges",
    description: "Can inspect college seats, intake, affiliation, and cutoffs",
  },
  {
    id: "colleges.create",
    name: "Create Colleges",
    category: "Colleges",
    description: "Can onboard new medical colleges to the portal",
  },
  {
    id: "colleges.edit",
    name: "Edit Colleges",
    category: "Colleges",
    description: "Can update college details, seats, and fees",
  },
  {
    id: "colleges.delete",
    name: "Delete Colleges",
    category: "Colleges",
    description: "Can remove colleges from participating lists",
  },

  // 5. Courses
  {
    id: "courses.view",
    name: "View Courses",
    category: "Courses",
    description: "Can view academic courses and degree catalogs (MBBS, BDS, etc.)",
  },
  {
    id: "courses.create",
    name: "Create Courses",
    category: "Courses",
    description: "Can add new academic course and degree offerings",
  },
  {
    id: "courses.edit",
    name: "Edit Courses",
    category: "Courses",
    description: "Can update course curriculum, durations, and eligibility",
  },
  {
    id: "courses.delete",
    name: "Delete Courses",
    category: "Courses",
    description: "Can remove academic courses from the catalog",
  },

  // 6. Streams
  {
    id: "streams.view",
    name: "View Streams",
    category: "Streams",
    description: "Can browse academic medical streams",
  },
  {
    id: "streams.create",
    name: "Create Streams",
    category: "Streams",
    description: "Can create new academic streams",
  },
  {
    id: "streams.edit",
    name: "Edit Streams",
    category: "Streams",
    description: "Can update stream code, descriptions, and hierarchy",
  },
  {
    id: "streams.delete",
    name: "Delete Streams",
    category: "Streams",
    description: "Can remove academic streams",
  },

  // 7. Counselling Requests
  {
    id: "counsellingRequests.view",
    name: "View Counselling Requests",
    category: "Counselling Requests",
    description: "Can browse all student counselling consultation requests",
  },
  {
    id: "counsellingRequests.viewDetails",
    name: "View Request Details",
    category: "Counselling Requests",
    description: "Can inspect full consultation preferences, budget, exam scores",
  },
  {
    id: "counsellingRequests.updateStatus",
    name: "Update Request Status",
    category: "Counselling Requests",
    description: "Can change consultation status (assigned, in progress, converted, closed)",
  },
  {
    id: "counsellingRequests.updatePriority",
    name: "Update Request Priority",
    category: "Counselling Requests",
    description: "Can change consultation urgency level (low, normal, high)",
  },

  // 7.1 Counselling Assignments
  {
    id: "counsellingAssignments.view",
    name: "View Counselling Assignments",
    category: "Counselling Assignments",
    description: "Can view assigned counsellor records and assignment directory",
  },
  {
    id: "counsellingAssignments.viewDetails",
    name: "View Assignment Details",
    category: "Counselling Assignments",
    description: "Can view in-depth assignment history and counselling consultation details",
  },
  {
    id: "counsellingAssignments.create",
    name: "Assign Counsellor",
    category: "Counselling Assignments",
    description: "Can assign an admissions counsellor to a student's counselling request",
  },
  {
    id: "counsellingAssignments.reassign",
    name: "Reassign Counsellor",
    category: "Counselling Assignments",
    description: "Can reassign an active consultation request to another counsellor",
  },
  {
    id: "counsellingAssignments.complete",
    name: "Complete Assignment",
    category: "Counselling Assignments",
    description: "Can mark a counselling consultation assignment as completed",
  },

  // 7.2 Counselling Follow-ups
  {
    id: "followUps.view",
    name: "View Follow-up Tasks",
    category: "Counselling Follow-ups",
    description: "Can browse and inspect candidate follow-up tasks and deadlines",
  },
  {
    id: "followUps.create",
    name: "Create Follow-up Tasks",
    category: "Counselling Follow-ups",
    description: "Can schedule and assign new follow-up tasks for candidates",
  },
  {
    id: "followUps.edit",
    name: "Edit Follow-up Tasks",
    category: "Counselling Follow-ups",
    description: "Can update task description, priority, deadline, and visibility",
  },
  {
    id: "followUps.complete",
    name: "Complete Follow-up Tasks",
    category: "Counselling Follow-ups",
    description: "Can record task outcome and mark follow-up actions as completed",
  },
  {
    id: "followUps.cancel",
    name: "Cancel Follow-up Tasks",
    category: "Counselling Follow-ups",
    description: "Can cancel obsolete or unneeded candidate follow-up tasks",
  },
  {
    id: "followUps.reassign",
    name: "Reassign Follow-up Tasks",
    category: "Counselling Follow-ups",
    description: "Can reassign an active follow-up task to another admissions counsellor",
  },

  // 8. Email Templates
  {
    id: "emailTemplates.view",
    name: "View Email Templates",
    category: "Email Templates",
    description: "Can view communications templates and delivery history log",
  },

  // 7.3 College Courses Management
  {
    id: "collegeCourses.view",
    name: "View College Courses",
    category: "Academic Management",
    description: "Can view college-course catalog, mapped courses, and seat capacities",
  },
  {
    id: "collegeCourses.create",
    name: "Create College Courses",
    category: "Academic Management",
    description: "Can configure and map courses offered by colleges",
  },
  {
    id: "collegeCourses.edit",
    name: "Edit College Courses",
    category: "Academic Management",
    description: "Can update college course details, seats, mode, and deadlines",
  },
  {
    id: "collegeCourses.delete",
    name: "Delete College Courses",
    category: "Academic Management",
    description: "Can remove or archive college-course mappings",
  },
  {
    id: "emailTemplates.create",
    name: "Create Email Templates",
    category: "Email Templates",
    description: "Can design and save new reusable email notification templates",
  },
  {
    id: "emailTemplates.edit",
    name: "Edit Email Templates",
    category: "Email Templates",
    description: "Can update template subject, body, variables, and status",
  },
  {
    id: "emailTemplates.delete",
    name: "Delete Email Templates",
    category: "Email Templates",
    description: "Can delete email templates from the repository",
  },
  {
    id: "emailTemplates.send",
    name: "Send Emails",
    category: "Email Templates",
    description: "Can dispatch emails to candidates and students",
  },

  // 9. Contact Messages
  {
    id: "contacts.view",
    name: "View Contact Messages",
    category: "Contact Messages",
    description: "Can browse public contact inquiries and support submissions",
  },
  {
    id: "contacts.viewDetails",
    name: "View Contact Details",
    category: "Contact Messages",
    description: "Can open and read complete inquiry message details and candidate info",
  },

  // 10. Reports
  {
    id: "reports.view",
    name: "View Reports",
    category: "Reports",
    description: "Can view system admissions analytics and candidate distribution reports",
  },
  {
    id: "reports.export",
    name: "Export Reports",
    category: "Reports",
    description: "Can download and export admissions reports in CSV / Excel formats",
  },

  // 11. Role & Access Control (SuperAdmin Governance Only)
  {
    id: "view_roles",
    name: "View Roles & Staff",
    category: "SuperAdmin Governance",
    description: "Can view administrative roles and staff users (SuperAdmin only)",
  },
  {
    id: "create_roles",
    name: "Create Roles",
    category: "SuperAdmin Governance",
    description: "Can create administrative roles (SuperAdmin only)",
  },
  {
    id: "edit_roles",
    name: "Edit Roles",
    category: "SuperAdmin Governance",
    description: "Can modify administrative roles and permissions (SuperAdmin only)",
  },
  {
    id: "delete_roles",
    name: "Delete Roles",
    category: "SuperAdmin Governance",
    description: "Can remove administrative roles (SuperAdmin only)",
  },

  // 12. Premium Plans & Subscriptions Management
  {
    id: "premiumPlans.view",
    name: "View Premium Plans",
    category: "Premium Subscriptions",
    description: "Can view available subscription plans, pricing, and features",
  },
  {
    id: "premiumPlans.create",
    name: "Create Premium Plans",
    category: "SuperAdmin Governance",
    description: "Can configure and create new subscription packages (SuperAdmin only)",
  },
  {
    id: "premiumPlans.edit",
    name: "Edit Premium Plans",
    category: "SuperAdmin Governance",
    description: "Can update pricing, duration, and features of premium plans (SuperAdmin only)",
  },
  {
    id: "premiumPlans.delete",
    name: "Delete Premium Plans",
    category: "SuperAdmin Governance",
    description: "Can deactivate or remove premium subscription plans (SuperAdmin only)",
  },
  {
    id: "subscriptions.view",
    name: "View Student Subscriptions",
    category: "Premium Subscriptions",
    description: "Can view student subscribers, active validity, and entitlement tiers",
  },
  {
    id: "payments.view",
    name: "View Payment Ledger",
    category: "Premium Subscriptions",
    description: "Can view payment transactions, order IDs, and receipts",
  },
];

module.exports = PERMISSIONS;
