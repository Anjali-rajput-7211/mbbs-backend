const bcrypt = require("bcrypt");
const PERMISSIONS = require("../permissions");
const {
  User,
  College,
  University,
  Role,
  Stream,
  Degree,
  Course,
  Specialization,
  EmailTemplate,
  PremiumPlan,
} = require("../models");

// ==========================================
// 1. SEED DEFAULT MEDICAL COLLEGES
// ==========================================
const seedDefaultColleges = async () => {
  try {
    const collegeCount = await College.countDocuments();
    if (collegeCount === 0) {
      const defaultColleges = [
        {
          name: "All India Institute of Medical Sciences (AIIMS)",
          slug: "aiims-new-delhi",
          collegeType: "government",
          ownership: "Autonomous Central Government",
          establishedYear: 1956,
          location: {
            address: "Sri Aurobindo Marg, Ansari Nagar",
            city: "New Delhi",
            state: "Delhi",
            country: "India",
            pincode: "110029",
          },
          website: "https://www.aiims.edu",
          contact: {
            email: "admissions@aiims.edu",
            phone: "+91 11 2658 8500",
          },
          status: "active",
          isVerified: true,
        },
        {
          name: "Christian Medical College (CMC)",
          slug: "cmc-vellore",
          collegeType: "private",
          ownership: "Private / Trust",
          establishedYear: 1900,
          location: {
            address: "Ida Scudder Road",
            city: "Vellore",
            state: "Tamil Nadu",
            country: "India",
            pincode: "632004",
          },
          website: "https://www.cmch-vellore.edu",
          contact: {
            email: "registrar@cmch-vellore.edu",
            phone: "+91 416 228 4202",
          },
          status: "active",
          isVerified: true,
        },
        {
          name: "King George's Medical University (KGMU)",
          slug: "kgmu-lucknow",
          collegeType: "government",
          ownership: "State Government",
          establishedYear: 1911,
          location: {
            address: "Shah Mina Rd, Chowk",
            city: "Lucknow",
            state: "Uttar Pradesh",
            country: "India",
            pincode: "226003",
          },
          website: "https://www.kgmu.org",
          contact: {
            email: "info@kgmu.org",
            phone: "+91 522 225 7450",
          },
          status: "active",
          isVerified: true,
        },
        {
          name: "Kasturba Medical College (KMC)",
          slug: "kmc-manipal",
          collegeType: "deemed",
          ownership: "MAHE Deemed University",
          establishedYear: 1953,
          location: {
            address: "Madhav Nagar",
            city: "Manipal",
            state: "Karnataka",
            country: "India",
            pincode: "576104",
          },
          website: "https://manipal.edu/kmc-manipal.html",
          contact: {
            email: "office.kmc@manipal.edu",
            phone: "+91 820 292 2367",
          },
          status: "active",
          isVerified: true,
        },
        {
          name: "Maulana Azad Medical College (MAMC)",
          slug: "mamc-delhi",
          collegeType: "government",
          ownership: "Delhi State Government",
          establishedYear: 1958,
          location: {
            address: "2, Bahadur Shah Zafar Marg",
            city: "New Delhi",
            state: "Delhi",
            country: "India",
            pincode: "110002",
          },
          website: "https://mamc.ac.in",
          contact: {
            email: "dean@mamc.ac.in",
            phone: "+91 11 2323 1471",
          },
          status: "active",
          isVerified: true,
        },
      ];

      await College.insertMany(defaultColleges);
      console.log("Seeded default medical colleges into database!");
    }
  } catch (error) {
    console.log("Seeding colleges error:", error.message);
  }
};

// ==========================================
// 2. SEED DEFAULT ROLES
// ==========================================
const seedDefaultRoles = async () => {
  try {
    const roleCount = await Role.countDocuments();
    if (roleCount === 0) {
      const allPermissionIds = PERMISSIONS.map((p) => p.id);

      const defaultRoles = [
        {
          name: "Super Admin",
          description: "Full system administration with unrestricted access to all modules and settings",
          permissions: allPermissionIds,
          isSuperAdmin: true,
          status: "active",
        },
        {
          name: "Admissions Counsellor",
          description: "Manages candidate profiles, verifies documents, and tracks counselling rounds",
          permissions: [
            "view_students",
            "add_students",
            "edit_students",
            "view_colleges",
            "view_analytics",
          ],
          isSuperAdmin: false,
          status: "active",
        },
        {
          name: "College Coordinator",
          description: "Manages participating college listings, seat matrices, and college details",
          permissions: [
            "view_students",
            "view_colleges",
            "add_colleges",
            "edit_colleges",
            "view_analytics",
          ],
          isSuperAdmin: false,
          status: "active",
        },
      ];

      await Role.insertMany(defaultRoles);
      console.log("Seeded default system roles into database!");
    }
  } catch (error) {
    console.log("Seeding roles error:", error.message);
  }
};

// ==========================================
// 3. SEED DEFAULT ACADEMIC STREAMS
// ==========================================
const seedDefaultStreams = async () => {
  try {
    const streamCount = await Stream.countDocuments();
    if (streamCount === 0) {
      const defaultStreams = [
        {
          name: "Medical Sciences (Allopathy)",
          slug: "medical-sciences",
          code: "MED",
          description: "Premier undergraduate & postgraduate clinical medical sciences, clinical surgery, and super specialities.",
          displayOrder: 1,
          status: "active",
        },
        {
          name: "Dental Sciences",
          slug: "dental-sciences",
          code: "DENT",
          description: "Oral healthcare, orthodontics, maxillofacial surgery, and clinical dentistry.",
          displayOrder: 2,
          status: "active",
        },
        {
          name: "AYUSH & Traditional Medicine",
          slug: "ayush-traditional",
          code: "AYUSH",
          description: "Integrated traditional Indian systems of healthcare including Ayurveda, Yoga, Unani, Siddha, and Homeopathy.",
          displayOrder: 3,
          status: "active",
        },
        {
          name: "Nursing & Allied Health",
          slug: "nursing-allied",
          code: "NURS",
          description: "Professional bedside nursing, critical patient care, healthcare administration, and paramedical sciences.",
          displayOrder: 4,
          status: "active",
        },
      ];

      await Stream.insertMany(defaultStreams);
      console.log("Seeded default medical streams!");
    }
  } catch (error) {
    console.log("Seeding streams error:", error.message);
  }
};

// ==========================================
// 4. SEED DEFAULT DEGREES
// ==========================================
const seedDefaultDegrees = async () => {
  try {
    const count = await Degree.countDocuments();
    if (count === 0) {
      const medStream = await Stream.findOne({ code: "MED" }) || await Stream.findOne();
      const streamIds = medStream ? [medStream._id] : [];

      const defaultDegrees = [
        {
          name: "Undergraduate Medical Degree",
          shortName: "UG",
          code: "UG",
          slug: "undergraduate-medical-degree",
          level: "undergraduate",
          degreeType: "professional",
          defaultDuration: { value: 5.5, unit: "years" },
          description: "Primary graduate medical qualifications (MBBS, BDS, BAMS, BHMS) following 10+2 secondary education.",
          streams: streamIds,
          displayOrder: 1,
          status: "active",
        },
        {
          name: "Postgraduate Medical Degree",
          shortName: "PG",
          code: "PG",
          slug: "postgraduate-medical-degree",
          level: "postgraduate",
          degreeType: "professional",
          defaultDuration: { value: 3, unit: "years" },
          description: "Specialized medical master's qualifications including MD (Doctor of Medicine) and MS (Master of Surgery).",
          streams: streamIds,
          displayOrder: 2,
          status: "active",
        },
        {
          name: "Super Speciality Medical Degree",
          shortName: "SS",
          code: "SS",
          slug: "super-speciality-degree",
          level: "postdoctoral",
          degreeType: "research",
          defaultDuration: { value: 3, unit: "years" },
          description: "Advanced tertiary super-specialization programs including DM (Doctorate of Medicine) and MCh (Magister Chirurgiae).",
          streams: streamIds,
          displayOrder: 3,
          status: "active",
        },
        {
          name: "Postgraduate Clinical Diploma",
          shortName: "DIPLOMA",
          code: "DIP",
          slug: "postgraduate-clinical-diploma",
          level: "diploma",
          degreeType: "vocational",
          defaultDuration: { value: 2, unit: "years" },
          description: "Clinical post-graduate diploma certifications in specific branches of medicine and surgery.",
          streams: streamIds,
          displayOrder: 4,
          status: "active",
        },
      ];

      await Degree.insertMany(defaultDegrees);
      console.log("Seeded default degrees!");
    }
  } catch (error) {
    console.log("Seeding degrees error:", error.message);
  }
};

// ==========================================
// 5. SEED DEFAULT COURSES
// ==========================================
const seedDefaultCourses = async () => {
  try {
    const count = await Course.countDocuments();
    if (count === 0) {
      const medStream = await Stream.findOne({ code: "MED" }) || await Stream.findOne();
      const dentStream = await Stream.findOne({ code: "DENT" }) || medStream;
      const ayushStream = await Stream.findOne({ code: "AYUSH" }) || medStream;

      const ugDegree = await Degree.findOne({ level: "undergraduate" }) || await Degree.findOne();
      const pgDegree = await Degree.findOne({ level: "postgraduate" }) || ugDegree;
      const ssDegree = await Degree.findOne({ level: "postdoctoral" }) || pgDegree;

      if (!medStream || !ugDegree) return;

      const defaultCourses = [
        {
          name: "Bachelor of Medicine and Bachelor of Surgery",
          code: "MBBS",
          slug: "mbbs",
          description: "Premier undergraduate medical program for licensing allopathic physicians and surgeons in India.",
          stream: medStream._id,
          degree: ugDegree._id,
          duration: { value: 5.5, unit: "years" },
          eligibility: {
            minimumPercentage: 50,
            requiredSubjects: ["Physics", "Chemistry", "Biology"],
            requiredQualification: "10+2 with PCB (min 50%) + NEET-UG Qualified",
          },
          status: "active",
        },
        {
          name: "Bachelor of Dental Surgery",
          code: "BDS",
          slug: "bds",
          description: "Undergraduate dental medicine program for dental physicians, oral healthcare and surgery.",
          stream: dentStream._id,
          degree: ugDegree._id,
          duration: { value: 5, unit: "years" },
          eligibility: {
            minimumPercentage: 50,
            requiredSubjects: ["Physics", "Chemistry", "Biology"],
            requiredQualification: "10+2 with PCB (min 50%) + NEET-UG Qualified",
          },
          status: "active",
        },
        {
          name: "Doctor of Medicine",
          code: "MD",
          slug: "md",
          description: "Postgraduate medical degree focused on non-surgical clinical, paraclinical and pre-clinical disciplines.",
          stream: medStream._id,
          degree: pgDegree._id,
          duration: { value: 3, unit: "years" },
          eligibility: {
            minimumPercentage: 50,
            requiredSubjects: ["Allopathic Medicine"],
            requiredQualification: "MBBS Degree + Compulsory Internship + NEET-PG Qualified",
          },
          status: "active",
        },
        {
          name: "Master of Surgery",
          code: "MS",
          slug: "ms",
          description: "Postgraduate surgical specialization preparing surgical specialists across diverse surgical disciplines.",
          stream: medStream._id,
          degree: pgDegree._id,
          duration: { value: 3, unit: "years" },
          eligibility: {
            minimumPercentage: 50,
            requiredSubjects: ["Surgery", "Clinical Anatomy"],
            requiredQualification: "MBBS Degree + Compulsory Internship + NEET-PG Qualified",
          },
          status: "active",
        },
        {
          name: "Doctorate of Medicine (Super Speciality)",
          code: "DM",
          slug: "dm",
          description: "Highest level clinical super-speciality in medical branches such as Cardiology, Neurology, and Nephrology.",
          stream: medStream._id,
          degree: ssDegree._id,
          duration: { value: 3, unit: "years" },
          eligibility: {
            minimumPercentage: 50,
            requiredSubjects: ["Internal Medicine", "Pediatrics"],
            requiredQualification: "MD / DNB in relevant broad specialty + NEET-SS Qualified",
          },
          status: "active",
        },
        {
          name: "Magister Chirurgiae (Super Speciality Surgery)",
          code: "MCH",
          slug: "mch",
          description: "Highest level surgical super-speciality in disciplines such as Neurosurgery, Cardiothoracic, and Urology.",
          stream: medStream._id,
          degree: ssDegree._id,
          duration: { value: 3, unit: "years" },
          eligibility: {
            minimumPercentage: 50,
            requiredSubjects: ["General Surgery"],
            requiredQualification: "MS / DNB in surgical specialty + NEET-SS Qualified",
          },
          status: "active",
        },
        {
          name: "Bachelor of Ayurvedic Medicine and Surgery",
          code: "BAMS",
          slug: "bams",
          description: "Undergraduate traditional Ayurvedic medical sciences and modern medical diagnostics education.",
          stream: ayushStream._id,
          degree: ugDegree._id,
          duration: { value: 5.5, unit: "years" },
          eligibility: {
            minimumPercentage: 50,
            requiredSubjects: ["Physics", "Chemistry", "Biology"],
            requiredQualification: "10+2 with PCB (min 50%) + NEET-UG Qualified",
          },
          status: "active",
        },
        {
          name: "Bachelor of Homeopathic Medicine and Surgery",
          code: "BHMS",
          slug: "bhms",
          description: "Undergraduate education in classical Homeopathic medical system and modern healthcare practices.",
          stream: ayushStream._id,
          degree: ugDegree._id,
          duration: { value: 5.5, unit: "years" },
          eligibility: {
            minimumPercentage: 50,
            requiredSubjects: ["Physics", "Chemistry", "Biology"],
            requiredQualification: "10+2 with PCB (min 50%) + NEET-UG Qualified",
          },
          status: "active",
        },
      ];

      await Course.insertMany(defaultCourses);
      console.log("Seeded default courses!");
    }
  } catch (error) {
    console.log("Seeding courses error:", error.message);
  }
};

// ==========================================
// 6. SEED DEFAULT SPECIALIZATIONS
// ==========================================
const seedDefaultSpecializations = async () => {
  try {
    const count = await Specialization.countDocuments();
    if (count === 0) {
      const dmCourse = await Course.findOne({ code: "DM" }) || await Course.findOne();
      const msCourse = await Course.findOne({ code: "MS" }) || dmCourse;
      const mdCourse = await Course.findOne({ code: "MD" }) || dmCourse;

      if (!dmCourse) return;

      const defaultSpecializations = [
        {
          name: "Cardiology",
          code: "CARDIO",
          slug: "cardiology",
          course: dmCourse._id,
          duration: { value: 3, unit: "years" },
          description: "Diagnosis, medical management, and interventional therapy of congenital and acquired heart diseases.",
          careerOptions: ["Chief Cardiologist", "Interventional Cardiologist", "Academic Professor"],
          status: "active",
        },
        {
          name: "Neurology",
          code: "NEURO",
          slug: "neurology",
          course: dmCourse._id,
          duration: { value: 3, unit: "years" },
          description: "Disorders of the brain, spinal cord, peripheral nerves, and neuromuscular junctions.",
          careerOptions: ["Consultant Neurologist", "Neuro-intensivist", "Stroke Specialist"],
          status: "active",
        },
        {
          name: "Pediatrics",
          code: "PEDIAT",
          slug: "pediatrics",
          course: mdCourse._id,
          duration: { value: 3, unit: "years" },
          description: "Comprehensive medical care for infants, children, and adolescents.",
          careerOptions: ["Pediatric Consultant", "Neonatologist", "Child Healthcare Specialist"],
          status: "active",
        },
        {
          name: "General Surgery",
          code: "GENSURG",
          slug: "general-surgery",
          course: msCourse._id,
          duration: { value: 3, unit: "years" },
          description: "Operative management of abdominal organs, trauma, soft tissues, and general operative conditions.",
          careerOptions: ["General Surgeon", "Trauma Specialist", "Laparoscopic Surgeon"],
          status: "active",
        },
        {
          name: "Orthopedics",
          code: "ORTHO",
          slug: "orthopedics",
          course: msCourse._id,
          duration: { value: 3, unit: "years" },
          description: "Care of the musculoskeletal system including bones, joints, ligaments, tendons, and spine.",
          careerOptions: ["Orthopedic Surgeon", "Joint Replacement Specialist", "Spine Surgeon"],
          status: "active",
        },
        {
          name: "Radio-Diagnosis & Imaging",
          code: "RADIO",
          slug: "radio-diagnosis-imaging",
          course: mdCourse._id,
          duration: { value: 3, unit: "years" },
          description: "Diagnostic interpretation of X-ray, Ultrasound, CT, MRI, PET scans and interventional radiology.",
          careerOptions: ["Radiologist", "Imaging Specialist", "Interventional Radiologist"],
          status: "active",
        },
        {
          name: "Dermatology, Venereology & Leprosy",
          code: "DERMA",
          slug: "dermatology",
          course: mdCourse._id,
          duration: { value: 3, unit: "years" },
          description: "Study and treatment of skin conditions, cosmetic dermatology, venereal diseases, and aesthetic medicine.",
          careerOptions: ["Consultant Dermatologist", "Dermatosurgeon", "Cosmetologist"],
          status: "active",
        },
        {
          name: "Obstetrics & Gynaecology",
          code: "OBGYN",
          slug: "obstetrics-gynaecology",
          course: msCourse._id,
          duration: { value: 3, unit: "years" },
          description: "Pregnancy, childbirth, female reproductive system disorders, and high-risk maternity care.",
          careerOptions: ["Obstetrician & Gynaecologist", "Fertility Specialist", "Gynae-Oncologist"],
          status: "active",
        },
      ];

      await Specialization.insertMany(defaultSpecializations);
      console.log("Seeded default specializations!");
    }
  } catch (error) {
    console.log("Seeding specializations error:", error.message);
  }
};

// ==========================================
// 7. SEED COUNSELLING DEFAULTS (ADMINS & RULES)
// ==========================================
const seedCounsellingDefaults = async () => {
  try {
    // 1. Seed Super Admin
    const superAdminEmail = "superadmin@medcounsel.org";
    let superAdmin = await User.findOne({ email: superAdminEmail });
    if (!superAdmin) {
      const hashedPass = await bcrypt.hash("SuperAdmin@123", 10);
      superAdmin = await User.create({
        name: "Super Administrator",
        email: superAdminEmail,
        password: hashedPass,
        gender: "other",
        age: 35,
        phone: "+91 90000 00001",
        role: "superAdmin",
        status: "active",
        isVerified: true,
        permissions: PERMISSIONS.map((p) => p.id),
      });
      console.log("Seeded Super Admin user:", superAdminEmail);
    } else if (superAdmin.role !== "superAdmin") {
      superAdmin.role = "superAdmin";
      superAdmin.status = "active";
      await superAdmin.save();
    }

    // 2. Ensure existing admin Anjali Rajput has 'admin' role & active status
    const anjaliAdmin = await User.findOne({ email: "rajputanjali7211@gmail.com" });
    if (anjaliAdmin) {
      anjaliAdmin.role = "admin";
      anjaliAdmin.status = "active";
      if (!anjaliAdmin.permissions || anjaliAdmin.permissions.length === 0) {
        anjaliAdmin.permissions = [
          "view_students",
          "edit_students",
          "verify_student_documents",
          "view_colleges",
          "add_colleges",
          "edit_colleges",
          "view_courses",
          "view_analytics",
          "export_reports",
        ];
      }
      await anjaliAdmin.save();
    }

    // 2b. Ensure primary developer / superadmin Vijay Dinodia has active status and all permissions
    const vijayEmail = (process.env.EMAIL_USER || "vijaydinodia548@gmail.com").toLowerCase().trim();
    let vijayUser = await User.findOne({ email: vijayEmail });
    if (vijayUser) {
      vijayUser.role = "superAdmin";
      vijayUser.status = "active";
      vijayUser.isVerified = true;
      vijayUser.permissions = PERMISSIONS.map((p) => p.id);
      await vijayUser.save();
    }

    // 3. Seed demo counselling admin
    const demoAdminEmail = "admin@medcounsel.org";
    let demoAdmin = await User.findOne({ email: demoAdminEmail });
    if (!demoAdmin) {
      const hashedPass = await bcrypt.hash("Admin@12345", 10);
      demoAdmin = await User.create({
        name: "Counselling Officer (Admin)",
        email: demoAdminEmail,
        password: hashedPass,
        gender: "female",
        age: 28,
        phone: "+91 99999 00000",
        role: "admin",
        status: "active",
        isVerified: true,
        permissions: [
          "view_students",
          "edit_students",
          "verify_student_documents",
          "view_colleges",
          "view_courses",
          "view_analytics",
          "export_reports",
        ],
      });
      console.log("Seeded demo Admin user:", demoAdminEmail);
    }
  } catch (error) {
    console.log("Seeding counselling defaults error:", error.message);
  }
};

// Seed Default Email Templates (Beginner Friendly)
const seedDefaultEmailTemplates = async () => {
  try {
    const templateCount = await EmailTemplate.countDocuments();
    if (templateCount === 0) {
      const emailTemplates = [
        {
          title: "NEET Verification OTP",
          description: "Hello Candidate, your one-time verification security code is 749215. Valid for 5 minutes.",
        },
        {
          title: "Candidate Registration Welcome",
          description: "Dear Candidate, welcome! Your application for the MBBS counselling session is registered successfully.",
        },
        {
          title: "Document Verification Approved",
          description: "Dear Candidate, your certificates and NEET eligibility proofs have been verified and approved.",
        },
        {
          title: "Provisional Seat Allotment Letter",
          description: "Dear Candidate, congratulations! You have been provisionally allotted an MBBS seat. Please review your allotment details.",
        },
      ];
      await EmailTemplate.insertMany(emailTemplates);
      console.log("Seeded default Email Templates!");
    }
  } catch (error) {
    console.log("Seeding email templates error:", error.message);
  }
};

// Seed Default Universities
const seedDefaultUniversities = async () => {
  try {
    const uniCount = await University.countDocuments();
    if (uniCount === 0) {
      const defaultUnis = [
        {
          name: "All India Institute of Medical Sciences (AIIMS)",
          shortName: "AIIMS",
          slug: "aiims-new-delhi",
          type: "central",
          establishedYear: 1956,
          description: "Apex medical education and research institute of national importance.",
          location: {
            address: "Sri Aurobindo Marg, Ansari Nagar",
            city: "New Delhi",
            state: "Delhi",
            country: "India",
            pincode: "110029",
          },
          contact: {
            email: "registrar@aiims.edu",
            phone: "+91 11 2658 8500",
          },
          website: "https://www.aiims.edu",
          status: "active",
          isVerified: true,
          recognition: [{ name: "NMC", year: 1956 }, { name: "UGC", year: 1956 }],
          accreditation: [{ name: "NAAC", grade: "A++", score: "3.85", year: 2024 }],
        },
        {
          name: "King George's Medical University",
          shortName: "KGMU",
          slug: "kgmu-lucknow",
          type: "state",
          establishedYear: 1911,
          description: "One of the oldest and most prestigious state medical universities in India.",
          location: {
            address: "Shah Mina Rd, Chowk",
            city: "Lucknow",
            state: "Uttar Pradesh",
            country: "India",
            pincode: "226003",
          },
          contact: {
            email: "info@kgmu.org",
            phone: "+91 522 225 7450",
          },
          website: "https://www.kgmu.org",
          status: "active",
          isVerified: true,
          recognition: [{ name: "NMC", year: 1911 }],
          accreditation: [{ name: "NAAC", grade: "A+", score: "3.62", year: 2023 }],
        },
        {
          name: "Manipal Academy of Higher Education",
          shortName: "MAHE",
          slug: "mahe-manipal",
          type: "deemed",
          establishedYear: 1953,
          description: "Premier deemed-to-be university recognized as an Institute of Eminence.",
          location: {
            address: "Madhav Nagar",
            city: "Manipal",
            state: "Karnataka",
            country: "India",
            pincode: "576104",
          },
          contact: {
            email: "admissions@manipal.edu",
            phone: "+91 92437 77700",
          },
          website: "https://www.manipal.edu",
          status: "active",
          isVerified: true,
          recognition: [{ name: "UGC", year: 1993 }, { name: "NMC", year: 1953 }],
          accreditation: [{ name: "NAAC", grade: "A++", score: "3.78", year: 2025 }],
        },
        {
          name: "Delhi University - Faculty of Medical Sciences",
          shortName: "DU-FMSc",
          slug: "du-fmsc-delhi",
          type: "central",
          establishedYear: 1922,
          description: "Central collegiate university governing top medical colleges in Delhi.",
          location: {
            address: "V.P. Chest Institute Building, University of Delhi",
            city: "New Delhi",
            state: "Delhi",
            country: "India",
            pincode: "110007",
          },
          contact: {
            email: "dean_medical@du.ac.in",
            phone: "+91 11 2766 7777",
          },
          website: "http://fmsc.du.ac.in",
          status: "active",
          isVerified: true,
          recognition: [{ name: "UGC", year: 1922 }, { name: "NMC", year: 1950 }],
          accreditation: [{ name: "NAAC", grade: "A+", score: "3.60", year: 2023 }],
        },
      ];
      await University.insertMany(defaultUnis);
      console.log("Seeded default Universities!");
    }
  } catch (error) {
    console.log("Seeding universities error:", error.message);
  }
};

// 10. Seed standard medical entrance exams
const seedDefaultEntranceExams = async () => {
  try {
    const { EntranceExam } = require("../models");
    const count = await EntranceExam.countDocuments();
    if (count === 0) {
      const defaultExams = [
        {
          name: "NEET UG",
          code: "NEET_UG",
          admissionLevel: "UG",
          conductingBody: "NTA",
          maxScore: 720,
          description: "National Eligibility cum Entrance Test for Undergraduate Medical (MBBS, BDS, AYUSH).",
        },
        {
          name: "NEET PG",
          code: "NEET_PG",
          admissionLevel: "PG",
          conductingBody: "NBEMS",
          maxScore: 800,
          description: "National Eligibility cum Entrance Test for Postgraduate Medical (MD/MS/PG Diploma).",
        },
        {
          name: "INI-CET",
          code: "INI_CET",
          admissionLevel: "PG",
          conductingBody: "AIIMS New Delhi",
          maxScore: 200,
          description: "Institute of National Importance Combined Entrance Test for AIIMS, JIPMER, PGIMER, NIMHANS.",
        },
        {
          name: "NEET MDS",
          code: "NEET_MDS",
          admissionLevel: "PG",
          conductingBody: "NBEMS",
          maxScore: 960,
          description: "National Eligibility cum Entrance Test for Master of Dental Surgery.",
        },
        {
          name: "AIIMS Paramedical & B.Sc Nursing",
          code: "AIIMS_NURSING",
          admissionLevel: "UG",
          conductingBody: "AIIMS New Delhi",
          maxScore: 100,
          description: "Undergraduate Nursing and Paramedical Admissions.",
        },
      ];
      await EntranceExam.insertMany(defaultExams);
      console.log("Seeded standard entrance exams catalog.");
    }
  } catch (err) {
    console.log("Error seeding entrance exams:", err.message);
  }
};

// ==========================================
// 11. SEED DEFAULT PREMIUM SUBSCRIPTION PLANS
// ==========================================
const seedDefaultPremiumPlans = async () => {
  try {
    const count = await PremiumPlan.countDocuments();
    if (count === 0) {
      const defaultPlans = [
        {
          name: "Basic Plan",
          code: "basic",
          description: "Essential counselling access with recommended colleges list and standard admission info.",
          price: 999,
          currency: "INR",
          durationDays: 30,
          tierLevel: 1,
          features: [
            "Basic counselling results access",
            "Personalized recommended medical colleges list",
            "Basic admission cut-off score analysis",
            "Standard email admissions advisory",
          ],
          badge: "Essential",
          isRecommended: false,
          status: "active",
          sortOrder: 1,
        },
        {
          name: "Premium Plan",
          code: "premium",
          description: "Complete counselling results, in-depth college comparison, quota matrix, and priority remarks.",
          price: 2999,
          currency: "INR",
          durationDays: 90,
          tierLevel: 2,
          features: [
            "Detailed counselling results dossier",
            "Expert & AI recommended medical colleges",
            "Multi-college fee, cutoff & quota comparison",
            "Complete course, degree & seat matrix breakdown",
            "Personalized admissions officer remarks & guidance",
            "Priority advisory response time (within 12 hrs)",
          ],
          badge: "Most Popular",
          isRecommended: true,
          status: "active",
          sortOrder: 2,
        },
        {
          name: "Premium Plus Plan",
          code: "premium_plus",
          description: "All-inclusive dedicated VIP counselling suite with 1-on-1 advisor calls and mock choice filling.",
          price: 4999,
          currency: "INR",
          durationDays: 180,
          tierLevel: 3,
          features: [
            "All Premium Plan features included",
            "Dedicated 1-on-1 senior admissions officer assigned",
            "Live video choice-filling walkthrough & simulation",
            "Round-by-round seat allotment strategy & escalation",
            "Comprehensive document verification checklist audit",
            "Direct WhatsApp & phone advisory support",
          ],
          badge: "Best Value",
          isRecommended: false,
          status: "active",
          sortOrder: 3,
        },
      ];

      await PremiumPlan.insertMany(defaultPlans);
      console.log("Seeded default premium subscription plans.");
    }
  } catch (err) {
    console.log("Error seeding premium plans:", err.message);
  }
};

// Master seeder function
const initDatabase = async () => {
  try {
    await seedDefaultUniversities();
    await seedDefaultColleges();
    await seedDefaultRoles();
    await seedDefaultStreams();
    await seedDefaultDegrees();
    await seedDefaultCourses();
    await seedDefaultSpecializations();
    await seedCounsellingDefaults();
    await seedDefaultEmailTemplates();
    await seedDefaultEntranceExams();
    await seedDefaultPremiumPlans();
    console.log("All default data checked & initialized successfully!");
  } catch (err) {
    console.log("Database initialization error:", err.message);
  }
};

module.exports = {
  initDatabase,
  seedDefaultUniversities,
  seedDefaultColleges,
  seedDefaultRoles,
  seedDefaultStreams,
  seedDefaultDegrees,
  seedDefaultCourses,
  seedDefaultSpecializations,
  seedCounsellingDefaults,
  seedDefaultEntranceExams,
  seedDefaultPremiumPlans,
};

