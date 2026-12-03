const mongoose = require("mongoose");
const { CollegeCourse, College, Course, Stream, Specialization, User } = require("../models");

function escapeRegex(text) {
  return String(text || "").replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
}

// ==========================================
// 1. CREATE COLLEGE COURSE MAPPING
// POST /api/admin/college-courses
// Connects an existing College with a Course and optional Specialization
// ==========================================
exports.createCollegeCourse = async (req, res) => {
  try {
    const {
      college,
      course,
      stream,
      specialization,
      duration = 5,
      totalSeats = 0,
      availableSeats = 0,
      mode = "offline",
      admissionOpen = true,
      applicationDeadline,
      status = "active",
    } = req.body;

    // 1. Validate required fields
    if (!college) {
      return res.status(400).json({
        success: false,
        message: "College ID is required",
      });
    }

    if (!course) {
      return res.status(400).json({
        success: false,
        message: "Course ID is required",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(college)) {
      return res.status(400).json({
        success: false,
        message: "Invalid College ID format",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(course)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Course ID format",
      });
    }

    // 2. Verify College exists
    const collegeRecord = await College.findOne({
      _id: college,
      isDeleted: { $ne: true },
    });

    if (!collegeRecord) {
      return res.status(404).json({
        success: false,
        message: "Selected college does not exist or has been removed",
      });
    }

    // 3. Verify Course exists
    const courseRecord = await Course.findOne({
      _id: course,
      isDeleted: { $ne: true },
    });

    if (!courseRecord) {
      return res.status(404).json({
        success: false,
        message: "Selected course does not exist or has been removed",
      });
    }

    // 4. Verify Specialization if supplied
    let cleanSpecialization = null;
    if (specialization && specialization !== "none" && specialization !== "") {
      if (!mongoose.Types.ObjectId.isValid(specialization)) {
        return res.status(400).json({
          success: false,
          message: "Invalid Specialization ID format",
        });
      }

      const specRecord = await Specialization.findOne({
        _id: specialization,
        isDeleted: { $ne: true },
      });

      if (!specRecord) {
        return res.status(404).json({
          success: false,
          message: "Selected specialization does not exist or has been removed",
        });
      }

      // Check if specialization belongs to the selected course (if mapped)
      if (specRecord.course && specRecord.course.toString() !== course.toString()) {
        return res.status(400).json({
          success: false,
          message: `Specialization "${specRecord.name}" is not associated with course "${courseRecord.name}".`,
        });
      }

      cleanSpecialization = specRecord._id;
    }

    // 4.1 Verify Stream if supplied or auto-associate from Course
    let cleanStream = null;
    if (stream && stream !== "none" && stream !== "") {
      if (mongoose.Types.ObjectId.isValid(stream)) {
        cleanStream = stream;
      }
    } else if (courseRecord.stream) {
      cleanStream = courseRecord.stream;
    }

    // 5. Numerical and enum validations
    const numDuration = Number(duration);
    if (isNaN(numDuration) || numDuration <= 0) {
      return res.status(400).json({
        success: false,
        message: "Duration must be a valid positive number of years (greater than 0)",
      });
    }

    const numTotalSeats = Number(totalSeats);
    if (isNaN(numTotalSeats) || numTotalSeats < 0) {
      return res.status(400).json({
        success: false,
        message: "Total seats must be a number equal to or greater than 0",
      });
    }

    const numAvailableSeats = Number(availableSeats);
    if (isNaN(numAvailableSeats) || numAvailableSeats < 0) {
      return res.status(400).json({
        success: false,
        message: "Available seats must be a number equal to or greater than 0",
      });
    }

    if (numAvailableSeats > numTotalSeats) {
      return res.status(400).json({
        success: false,
        message: `Available seats (${numAvailableSeats}) cannot exceed total seats (${numTotalSeats})`,
      });
    }

    const validModes = ["online", "offline", "hybrid"];
    if (!validModes.includes(String(mode).toLowerCase())) {
      return res.status(400).json({
        success: false,
        message: "Mode must be one of: online, offline, hybrid",
      });
    }

    const validStatuses = ["active", "inactive"];
    if (!validStatuses.includes(String(status).toLowerCase())) {
      return res.status(400).json({
        success: false,
        message: "Status must be either active or inactive",
      });
    }

    let parsedDeadline = null;
    if (applicationDeadline) {
      parsedDeadline = new Date(applicationDeadline);
      if (isNaN(parsedDeadline.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Application deadline must be a valid date",
        });
      }
    }

    // 6. Scoped Admin authorization check
    if (req.user && req.userRole !== "superAdmin") {
      if (req.user.college && req.user.college.toString() !== college.toString()) {
        return res.status(403).json({
          success: false,
          message: "Access Denied: You are only authorized to configure courses for your assigned college.",
        });
      }
    }

    // 7. Check for duplicate mapping
    const duplicateQuery = {
      college: collegeRecord._id,
      course: courseRecord._id,
      isDeleted: { $ne: true },
    };

    if (cleanSpecialization) {
      duplicateQuery.specialization = cleanSpecialization;
    } else {
      duplicateQuery.$or = [
        { specialization: null },
        { specialization: { $exists: false } },
      ];
    }

    const existingMapping = await CollegeCourse.findOne(duplicateQuery);
    if (existingMapping) {
      return res.status(400).json({
        success: false,
        message: `This college (${collegeRecord.name}) already offers course "${courseRecord.name}"${cleanSpecialization ? " with this specialization" : ""}. Duplicate mappings are not permitted.`,
      });
    }

    // 8. Create new CollegeCourse document
    const newCollegeCourse = await CollegeCourse.create({
      college: collegeRecord._id,
      course: courseRecord._id,
      stream: cleanStream,
      specialization: cleanSpecialization,
      duration: numDuration,
      totalSeats: numTotalSeats,
      availableSeats: numAvailableSeats,
      mode: String(mode).toLowerCase(),
      admissionOpen: Boolean(admissionOpen),
      applicationDeadline: parsedDeadline,
      status: String(status).toLowerCase(),
      createdBy: req.userId || req.user?._id || null,
      updatedBy: req.userId || req.user?._id || null,
    });

    const populated = await CollegeCourse.findById(newCollegeCourse._id)
      .populate("college", "name logo collegeType ownership location")
      .populate("stream", "name code shortName")
      .populate({
        path: "course",
        select: "name code description duration stream degree",
        populate: [
          { path: "stream", select: "name code" },
          { path: "degree", select: "name code level" },
        ],
      })
      .populate("specialization", "name code description");

    return res.status(201).json({
      success: true,
      message: `Course "${courseRecord.name}" successfully added to ${collegeRecord.name}`,
      data: populated,
    });
  } catch (error) {
    console.error("Create College Course error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to create college course mapping",
      error: error.message,
    });
  }
};

// ==========================================
// 2. GET ALL COLLEGE COURSES (WITH SEARCH, FILTER, PAGINATION & METRICS)
// GET /api/admin/college-courses
// ==========================================
exports.getAllCollegeCourses = async (req, res) => {
  try {
    const {
      search,
      college,
      course,
      stream,
      specialization,
      mode,
      admissionOpen,
      status,
      duration,
      page = 1,
      limit = 10,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;

    // 1. Build base query (exclude soft-deleted)
    const query = { isDeleted: { $ne: true } };

    // Scoped Admin constraint: if user has a college assigned
    if (req.user && req.userRole !== "superAdmin" && req.user.college) {
      query.college = req.user.college;
    } else if (college && college !== "all" && college.trim()) {
      if (mongoose.Types.ObjectId.isValid(college.trim())) {
        query.college = college.trim();
      }
    }

    if (course && course !== "all" && course.trim()) {
      if (mongoose.Types.ObjectId.isValid(course.trim())) {
        query.course = course.trim();
      }
    }

    if (stream && stream !== "all" && stream.trim()) {
      if (mongoose.Types.ObjectId.isValid(stream.trim())) {
        query.stream = stream.trim();
      }
    }

    if (specialization && specialization !== "all" && specialization.trim()) {
      if (specialization === "none") {
        query.$or = [{ specialization: null }, { specialization: { $exists: false } }];
      } else if (mongoose.Types.ObjectId.isValid(specialization.trim())) {
        query.specialization = specialization.trim();
      }
    }

    if (mode && mode !== "all" && ["online", "offline", "hybrid"].includes(mode.toLowerCase())) {
      query.mode = mode.toLowerCase();
    }

    if (admissionOpen !== undefined && admissionOpen !== "all" && admissionOpen !== "") {
      query.admissionOpen = admissionOpen === "true" || admissionOpen === true;
    }

    if (status && status !== "all" && ["active", "inactive"].includes(status.toLowerCase())) {
      query.status = status.toLowerCase();
    }

    if (duration && !isNaN(Number(duration))) {
      query.duration = Number(duration);
    }

    // 2. Text Search resolution across College, Course, Stream and Specialization names
    if (search && search.trim()) {
      const searchRegex = new RegExp(escapeRegex(search.trim()), "i");

      // Find matching College IDs
      const matchingColleges = await College.find({
        name: searchRegex,
        isDeleted: { $ne: true },
      }).select("_id");
      const colIds = matchingColleges.map((c) => c._id);

      // Find matching Course IDs
      const matchingCourses = await Course.find({
        $or: [{ name: searchRegex }, { code: searchRegex }],
        isDeleted: { $ne: true },
      }).select("_id");
      const crIds = matchingCourses.map((c) => c._id);

      // Find matching Stream IDs
      const matchingStreams = await Stream.find({
        $or: [{ name: searchRegex }, { code: searchRegex }, { shortName: searchRegex }],
        isDeleted: { $ne: true },
      }).select("_id");
      const stIds = matchingStreams.map((s) => s._id);

      // Find matching Specialization IDs
      const matchingSpecs = await Specialization.find({
        $or: [{ name: searchRegex }, { code: searchRegex }],
        isDeleted: { $ne: true },
      }).select("_id");
      const spIds = matchingSpecs.map((s) => s._id);

      query.$or = [
        { college: { $in: colIds } },
        { course: { $in: crIds } },
        { stream: { $in: stIds } },
        { specialization: { $in: spIds } },
      ];
    }

    // 3. Pagination setup
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const sortOptions = {};
    const validSortFields = ["createdAt", "duration", "totalSeats", "availableSeats", "status", "admissionOpen"];
    const sortField = validSortFields.includes(sortBy) ? sortBy : "createdAt";
    sortOptions[sortField] = sortOrder === "asc" ? 1 : -1;

    // 4. Execute Paginated Query with Population
    const [records, totalRecords] = await Promise.all([
      CollegeCourse.find(query)
        .populate("college", "name logo collegeType ownership location")
        .populate("stream", "name code shortName")
        .populate({
          path: "course",
          select: "name code stream degree duration",
          populate: [
            { path: "stream", select: "name code" },
            { path: "degree", select: "name code level" },
          ],
        })
        .populate("specialization", "name code")
        .populate("createdBy", "name email")
        .populate("updatedBy", "name email")
        .sort(sortOptions)
        .skip(skip)
        .limit(limitNum),
      CollegeCourse.countDocuments(query),
    ]);

    // 5. Calculate Comprehensive Module KPI Statistics
    const allActiveRecords = await CollegeCourse.find({ isDeleted: { $ne: true } })
      .populate("course", "name code")
      .populate("college", "name");

    let totalMappings = allActiveRecords.length;
    let activeMappings = 0;
    let inactiveMappings = 0;
    let openAdmissions = 0;
    let closedAdmissions = 0;
    let totalSeatsConfigured = 0;
    let totalAvailableSeats = 0;

    const mbbsCollegeSet = new Set();
    const bdsCollegeSet = new Set();

    allActiveRecords.forEach((item) => {
      if (item.status === "active") activeMappings++;
      if (item.status === "inactive") inactiveMappings++;
      if (item.admissionOpen) openAdmissions++;
      else closedAdmissions++;

      totalSeatsConfigured += Number(item.totalSeats) || 0;
      totalAvailableSeats += Number(item.availableSeats) || 0;

      const courseName = (item.course?.name || "").toUpperCase();
      const courseCode = (item.course?.code || "").toUpperCase();
      const colIdStr = item.college?._id?.toString() || item.college?.toString();

      if ((courseName.includes("MBBS") || courseCode.includes("MBBS")) && colIdStr) {
        mbbsCollegeSet.add(colIdStr);
      }
      if ((courseName.includes("BDS") || courseCode.includes("BDS")) && colIdStr) {
        bdsCollegeSet.add(colIdStr);
      }
    });

    const stats = {
      totalMappings,
      activeMappings,
      inactiveMappings,
      openAdmissions,
      closedAdmissions,
      collegesOfferingMBBS: mbbsCollegeSet.size,
      collegesOfferingBDS: bdsCollegeSet.size,
      totalSeatsConfigured,
      totalAvailableSeats,
    };

    return res.status(200).json({
      success: true,
      message: "College courses retrieved successfully",
      data: records,
      pagination: {
        totalRecords,
        currentPage: pageNum,
        totalPages: Math.ceil(totalRecords / limitNum) || 1,
        limit: limitNum,
        hasPrevPage: pageNum > 1,
        hasNextPage: pageNum < Math.ceil(totalRecords / limitNum),
      },
      stats,
    });
  } catch (error) {
    console.error("Get All College Courses error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve college courses",
      error: error.message,
    });
  }
};

// ==========================================
// 3. GET SINGLE COLLEGE COURSE DETAILS
// GET /api/admin/college-courses/:id
// ==========================================
exports.getCollegeCourseById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid College Course ID format",
      });
    }

    const record = await CollegeCourse.findOne({
      _id: id,
      isDeleted: { $ne: true },
    })
      .populate("college")
      .populate("stream", "name code shortName")
      .populate({
        path: "course",
        populate: [
          { path: "stream", select: "name code" },
          { path: "degree", select: "name code level" },
        ],
      })
      .populate("specialization")
      .populate("createdBy", "name email role")
      .populate("updatedBy", "name email role");

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "College course record not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "College course details retrieved successfully",
      data: record,
    });
  } catch (error) {
    console.error("Get College Course by ID error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve college course details",
      error: error.message,
    });
  }
};

// ==========================================
// 4. UPDATE COLLEGE COURSE MAPPING
// PATCH or PUT /api/admin/college-courses/:id
// ==========================================
exports.updateCollegeCourse = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      stream,
      specialization,
      duration,
      totalSeats,
      availableSeats,
      mode,
      admissionOpen,
      applicationDeadline,
      status,
    } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid College Course ID format",
      });
    }

    const existingRecord = await CollegeCourse.findOne({
      _id: id,
      isDeleted: { $ne: true },
    });

    if (!existingRecord) {
      return res.status(404).json({
        success: false,
        message: "College course record not found",
      });
    }

    // Scoped Admin check
    if (req.user && req.userRole !== "superAdmin" && req.user.college) {
      if (existingRecord.college.toString() !== req.user.college.toString()) {
        return res.status(403).json({
          success: false,
          message: "Forbidden: You are not authorized to edit records for this college.",
        });
      }
    }

    const updateFields = {};

    // 1. Duration validation
    if (duration !== undefined) {
      const numDuration = Number(duration);
      if (isNaN(numDuration) || numDuration <= 0) {
        return res.status(400).json({
          success: false,
          message: "Duration must be a positive number of years",
        });
      }
      updateFields.duration = numDuration;
    }

    // 1.1 Stream update
    if (stream !== undefined) {
      if (stream && stream !== "none" && stream !== "") {
        if (!mongoose.Types.ObjectId.isValid(stream)) {
          return res.status(400).json({
            success: false,
            message: "Invalid Stream ID format",
          });
        }
        updateFields.stream = stream;
      } else {
        updateFields.stream = null;
      }
    }

    // 2. Seat validations
    let targetTotalSeats = existingRecord.totalSeats;
    let targetAvailableSeats = existingRecord.availableSeats;

    if (totalSeats !== undefined) {
      const numTotalSeats = Number(totalSeats);
      if (isNaN(numTotalSeats) || numTotalSeats < 0) {
        return res.status(400).json({
          success: false,
          message: "Total seats must be a number equal to or greater than 0",
        });
      }
      targetTotalSeats = numTotalSeats;
      updateFields.totalSeats = numTotalSeats;
    }

    if (availableSeats !== undefined) {
      const numAvailableSeats = Number(availableSeats);
      if (isNaN(numAvailableSeats) || numAvailableSeats < 0) {
        return res.status(400).json({
          success: false,
          message: "Available seats must be a number equal to or greater than 0",
        });
      }
      targetAvailableSeats = numAvailableSeats;
      updateFields.availableSeats = numAvailableSeats;
    }

    if (targetAvailableSeats > targetTotalSeats) {
      return res.status(400).json({
        success: false,
        message: `Available seats (${targetAvailableSeats}) cannot exceed total seats (${targetTotalSeats})`,
      });
    }

    // 3. Mode validation
    if (mode !== undefined) {
      const validModes = ["online", "offline", "hybrid"];
      if (!validModes.includes(String(mode).toLowerCase())) {
        return res.status(400).json({
          success: false,
          message: "Mode must be one of: online, offline, hybrid",
        });
      }
      updateFields.mode = String(mode).toLowerCase();
    }

    // 4. Admission Open toggle
    if (admissionOpen !== undefined) {
      updateFields.admissionOpen = Boolean(admissionOpen);
    }

    // 5. Application Deadline
    if (applicationDeadline !== undefined) {
      if (applicationDeadline === null || applicationDeadline === "") {
        updateFields.applicationDeadline = null;
      } else {
        const parsed = new Date(applicationDeadline);
        if (isNaN(parsed.getTime())) {
          return res.status(400).json({
            success: false,
            message: "Application deadline must be a valid date",
          });
        }
        updateFields.applicationDeadline = parsed;
      }
    }

    // 6. Status validation
    if (status !== undefined) {
      const validStatuses = ["active", "inactive"];
      if (!validStatuses.includes(String(status).toLowerCase())) {
        return res.status(400).json({
          success: false,
          message: "Status must be either active or inactive",
        });
      }
      updateFields.status = String(status).toLowerCase();
    }

    // 7. Specialization update with duplicate check
    if (specialization !== undefined) {
      let cleanSpec = null;
      if (specialization && specialization !== "none" && specialization !== "") {
        if (!mongoose.Types.ObjectId.isValid(specialization)) {
          return res.status(400).json({
            success: false,
            message: "Invalid Specialization ID format",
          });
        }
        const specRecord = await Specialization.findOne({
          _id: specialization,
          isDeleted: { $ne: true },
        });
        if (!specRecord) {
          return res.status(404).json({
            success: false,
            message: "Selected specialization does not exist",
          });
        }
        cleanSpec = specRecord._id;
      }

      // Check if another document already has this college + course + new specialization
      const dupQuery = {
        _id: { $ne: existingRecord._id },
        college: existingRecord.college,
        course: existingRecord.course,
        isDeleted: { $ne: true },
      };
      if (cleanSpec) {
        dupQuery.specialization = cleanSpec;
      } else {
        dupQuery.$or = [{ specialization: null }, { specialization: { $exists: false } }];
      }

      const dup = await CollegeCourse.findOne(dupQuery);
      if (dup) {
        return res.status(400).json({
          success: false,
          message: "A mapping for this college, course, and selected specialization already exists.",
        });
      }

      updateFields.specialization = cleanSpec;
    }

    updateFields.updatedBy = req.userId || req.user?._id || null;

    const updated = await CollegeCourse.findByIdAndUpdate(
      id,
      { $set: updateFields },
      { new: true, runValidators: true }
    )
      .populate("college", "name logo collegeType ownership location")
      .populate("stream", "name code shortName")
      .populate({
        path: "course",
        populate: [
          { path: "stream", select: "name code" },
          { path: "degree", select: "name code level" },
        ],
      })
      .populate("specialization", "name code");

    return res.status(200).json({
      success: true,
      message: "College course configuration updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("Update College Course error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update college course mapping",
      error: error.message,
    });
  }
};

// ==========================================
// 5. TOGGLE RECORD STATUS (ACTIVE / INACTIVE)
// PATCH /api/admin/college-courses/:id/status
// ==========================================
exports.toggleCollegeCourseStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid College Course ID format",
      });
    }

    const record = await CollegeCourse.findOne({
      _id: id,
      isDeleted: { $ne: true },
    });

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "College course record not found",
      });
    }

    // Determine target status
    let nextStatus = status ? String(status).toLowerCase() : (record.status === "active" ? "inactive" : "active");
    if (!["active", "inactive"].includes(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: "Status must be either active or inactive",
      });
    }

    record.status = nextStatus;
    record.updatedBy = req.userId || req.user?._id || null;
    await record.save();

    return res.status(200).json({
      success: true,
      message: `Status updated to ${nextStatus}`,
      data: {
        _id: record._id,
        status: record.status,
      },
    });
  } catch (error) {
    console.error("Toggle College Course Status error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update status",
      error: error.message,
    });
  }
};

// ==========================================
// 6. DELETE / ARCHIVE COLLEGE COURSE
// DELETE /api/admin/college-courses/:id
// ==========================================
exports.deleteCollegeCourse = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid College Course ID format",
      });
    }

    const record = await CollegeCourse.findOne({
      _id: id,
      isDeleted: { $ne: true },
    });

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "College course mapping not found",
      });
    }

    // Soft delete
    record.isDeleted = true;
    record.deletedAt = new Date();
    record.updatedBy = req.userId || req.user?._id || null;
    await record.save();

    return res.status(200).json({
      success: true,
      message: "College course mapping removed successfully",
      data: {
        _id: record._id,
        isDeleted: true,
      },
    });
  } catch (error) {
    console.error("Delete College Course error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to remove college course mapping",
      error: error.message,
    });
  }
};

// ==========================================
// 7. GET ACTIVE COURSES OFFERED BY COLLEGE (PUBLIC / STUDENT / COUNSELLOR)
// GET /api/college-courses/college/:collegeId
// ==========================================
exports.getCoursesByCollege = async (req, res) => {
  try {
    const { collegeId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(collegeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid College ID format",
      });
    }

    const college = await College.findOne({
      _id: collegeId,
      isDeleted: { $ne: true },
    });

    if (!college) {
      return res.status(404).json({
        success: false,
        message: "College not found",
      });
    }

    const collegeCourses = await CollegeCourse.find({
      college: collegeId,
      status: "active",
      isDeleted: { $ne: true },
    })
      .populate("stream", "name code shortName")
      .populate({
        path: "course",
        populate: [
          { path: "stream", select: "name code slug" },
          { path: "degree", select: "name code level" },
        ],
      })
      .populate("specialization", "name code description")
      .sort({ "course.name": 1 });

    return res.status(200).json({
      success: true,
      message: "Courses offered by college fetched successfully",
      count: collegeCourses.length,
      college: {
        _id: college._id,
        name: college.name,
        logo: college.logo,
        collegeType: college.collegeType,
        ownership: college.ownership,
      },
      data: collegeCourses,
    });
  } catch (error) {
    console.error("Get Courses by College error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch courses for college",
      error: error.message,
    });
  }
};

// ==========================================
// 8. GET COLLEGES OFFERING A SPECIFIC COURSE (PUBLIC / STUDENT / COUNSELLOR)
// GET /api/college-courses/course/:courseId
// ==========================================
exports.getCollegesByCourse = async (req, res) => {
  try {
    const { courseId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(courseId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Course ID format",
      });
    }

    const course = await Course.findOne({
      _id: courseId,
      isDeleted: { $ne: true },
    })
      .populate("stream", "name code")
      .populate("degree", "name code level");

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }

    const offerings = await CollegeCourse.find({
      course: courseId,
      status: "active",
      isDeleted: { $ne: true },
    })
      .populate("college", "name logo collegeType ownership location establishedYear isVerified")
      .populate("stream", "name code shortName")
      .populate("specialization", "name code")
      .sort({ "college.name": 1 });

    return res.status(200).json({
      success: true,
      message: `Colleges offering ${course.name} fetched successfully`,
      count: offerings.length,
      course: {
        _id: course._id,
        name: course.name,
        code: course.code,
        stream: course.stream,
        degree: course.degree,
      },
      data: offerings,
    });
  } catch (error) {
    console.error("Get Colleges by Course error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch colleges offering course",
      error: error.message,
    });
  }
};

// ==========================================
// 9. GET DEDICATED MODULE STATISTICS (ADMIN & SUPERADMIN)
// GET /api/admin/college-courses/stats
// ==========================================
exports.getCollegeCourseStats = async (req, res) => {
  try {
    const filter = { isDeleted: { $ne: true } };
    if (req.user && req.userRole !== "superAdmin" && req.user.college) {
      filter.college = req.user.college;
    }

    const allRecords = await CollegeCourse.find(filter).populate("course", "name");

    let totalMappings = allRecords.length;
    let activeMappings = 0;
    let inactiveMappings = 0;
    let openAdmissions = 0;
    let closedAdmissions = 0;
    let totalSeatsConfigured = 0;
    let totalAvailableSeats = 0;

    const mbbsCollegeSet = new Set();
    const bdsCollegeSet = new Set();

    allRecords.forEach((item) => {
      if (item.status === "active") activeMappings++;
      if (item.status === "inactive") inactiveMappings++;
      if (item.admissionOpen) openAdmissions++;
      else closedAdmissions++;

      totalSeatsConfigured += Number(item.totalSeats) || 0;
      totalAvailableSeats += Number(item.availableSeats) || 0;

      const cName = (item.course?.name || "").toUpperCase();
      const colId = item.college?.toString();

      if (cName.includes("MBBS") && colId) mbbsCollegeSet.add(colId);
      if (cName.includes("BDS") && colId) bdsCollegeSet.add(colId);
    });

    return res.status(200).json({
      success: true,
      message: "College course statistics retrieved successfully",
      data: {
        totalMappings,
        activeMappings,
        inactiveMappings,
        openAdmissions,
        closedAdmissions,
        collegesOfferingMBBS: mbbsCollegeSet.size,
        collegesOfferingBDS: bdsCollegeSet.size,
        totalSeatsConfigured,
        totalAvailableSeats,
      },
    });
  } catch (error) {
    console.error("Get College Course Stats error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to calculate statistics",
      error: error.message,
    });
  }
};
