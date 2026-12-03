const mongoose = require("mongoose");
const { Stream, Degree, Course, Specialization, Application } = require("../models");
const {
  generateSlug,
  getUniqueSlug,
  parseDuration,
  normalizeDegreeLevel,
} = require("../utils/helpers");

// ==========================================
// 1. STREAM CONTROLLERS
// ==========================================

// GET /getAllStreams or GET /api/streams
exports.getAllStreams = async (req, res) => {
  try {
    const { trashed, includeDeleted, search, status } = req.query;

    let query = {};
    if (trashed === "true") {
      query = { isDeleted: true };
    } else if (includeDeleted === "true") {
      query = {};
    } else {
      query = { isDeleted: { $ne: true } };
    }

    if (status && status.trim()) {
      query.status = status.trim().toLowerCase();
    }

    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), "i");
      query.$or = [{ name: searchRegex }, { code: searchRegex }, { description: searchRegex }];
    }

    const streams = await Stream.find(query)
      .populate("parentStream", "name slug code")
      .populate("createdBy", "name email")
      .sort({ displayOrder: 1, createdAt: -1 });

    return res.json({
      success: true,
      count: streams.length,
      data: streams,
    });
  } catch (error) {
    console.log("Get all streams error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch streams",
      error: error.message,
    });
  }
};

// GET /getStreamById/:id
exports.getStreamById = async (req, res) => {
  try {
    const { id } = req.params;
    const stream = await Stream.findById(id)
      .populate("parentStream", "name slug code")
      .populate("createdBy", "name email");

    if (!stream) {
      return res.status(404).json({
        success: false,
        message: "Stream not found",
      });
    }

    return res.json({
      success: true,
      data: stream,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch stream details: " + error.message,
    });
  }
};

// POST /addStream
exports.addStream = async (req, res) => {
  try {
    const {
      name,
      code,
      shortName,
      slug,
      description,
      icon,
      image,
      parentStream,
      displayOrder,
      status,
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Stream name is required",
      });
    }

    const streamCode = (code || shortName || name.slice(0, 6)).trim().toUpperCase();
    const streamSlug = slug ? slug.trim().toLowerCase() : await getUniqueSlug(Stream, name);

    const newStream = new Stream({
      name: name.trim(),
      code: streamCode,
      slug: streamSlug,
      description: description ? description.trim() : "",
      icon: icon || null,
      image: image || null,
      parentStream: parentStream || null,
      displayOrder: displayOrder ? Number(displayOrder) : 0,
      status: status || "active",
      createdBy: req.user?._id || req.body.createdBy || null,
    });

    await newStream.save();

    return res.status(201).json({
      success: true,
      message: "Stream added successfully",
      data: newStream,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to add stream: " + error.message,
    });
  }
};

// PUT /updateStream/:id
exports.updateStream = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      code,
      shortName,
      slug,
      description,
      icon,
      image,
      parentStream,
      displayOrder,
      status,
    } = req.body;

    const stream = await Stream.findById(id);
    if (!stream) {
      return res.status(404).json({
        success: false,
        message: "Stream not found",
      });
    }

    if (name) stream.name = name.trim();
    if (code || shortName) stream.code = (code || shortName).trim().toUpperCase();
    if (slug) stream.slug = slug.trim().toLowerCase();
    if (description !== undefined) stream.description = description.trim();
    if (icon !== undefined) stream.icon = icon;
    if (image !== undefined) stream.image = image;
    if (parentStream !== undefined) stream.parentStream = parentStream || null;
    if (displayOrder !== undefined) stream.displayOrder = Number(displayOrder) || 0;
    if (status) stream.status = status;

    await stream.save();

    return res.json({
      success: true,
      message: "Stream updated successfully",
      data: stream,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update stream: " + error.message,
    });
  }
};

// DELETE /deleteStream/:id or DELETE /api/streams/:id
exports.deleteStream = async (req, res) => {
  try {
    const { id } = req.params;

    const stream = await Stream.findById(id);
    if (!stream) {
      return res.status(404).json({
        success: false,
        message: "Stream not found",
      });
    }

    // Safety checks: check if any Course or Application references this stream
    const relatedCoursesCount = await Course.countDocuments({
      stream: id,
      isDeleted: { $ne: true },
    });
    if (relatedCoursesCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete academic stream: ${relatedCoursesCount} course(s) reference this stream. Please reassign or deactivate the courses first, or deactivate this stream.`,
      });
    }

    const applicationCount = await Application.countDocuments({ stream: id });
    if (applicationCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete stream: It is referenced by ${applicationCount} student application(s). Deactivation is recommended to preserve candidate history.`,
      });
    }

    const isHard = req.query.hard === "true";

    if (isHard) {
      await Stream.findByIdAndDelete(id);
      return res.json({
        success: true,
        message: "Stream permanently deleted successfully",
      });
    }

    stream.isDeleted = true;
    stream.deletedAt = new Date();
    await stream.save();

    return res.json({
      success: true,
      message: "Stream moved to trash (soft deleted) successfully",
      data: stream,
    });
  } catch (error) {
    console.log("Delete stream error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete stream",
      error: error.message,
    });
  }
};

// DELETE /hardDeleteStream/:id
exports.hardDeleteStream = async (req, res) => {
  try {
    const { id } = req.params;

    const stream = await Stream.findById(id);
    if (!stream) {
      return res.status(404).json({
        success: false,
        message: "Stream not found",
      });
    }

    const relatedCoursesCount = await Course.countDocuments({
      stream: id,
      isDeleted: { $ne: true },
    });
    if (relatedCoursesCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot permanently delete stream: ${relatedCoursesCount} course(s) reference it.`,
      });
    }

    const applicationCount = await Application.countDocuments({ stream: id });
    if (applicationCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot permanently delete stream: ${applicationCount} candidate application(s) reference it.`,
      });
    }

    await Stream.findByIdAndDelete(id);

    return res.json({
      success: true,
      message: "Stream permanently removed from database",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to permanently delete stream: " + error.message,
    });
  }
};

// PATCH /api/streams/:id/status or PATCH /updateStreamStatus/:id
exports.updateStreamStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const stream = await Stream.findById(id);
    if (!stream) {
      return res.status(404).json({
        success: false,
        message: "Stream not found",
      });
    }

    let targetStatus;
    if (status) {
      const validStatuses = ["active", "inactive"];
      if (!validStatuses.includes(status.toLowerCase().trim())) {
        return res.status(400).json({
          success: false,
          message: "Status must be 'active' or 'inactive'",
        });
      }
      targetStatus = status.toLowerCase().trim();
    } else {
      targetStatus = stream.status === "active" ? "inactive" : "active";
    }

    stream.status = targetStatus;
    await stream.save();

    return res.status(200).json({
      success: true,
      message: `Stream status updated to ${targetStatus}`,
      data: stream,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update stream status: " + error.message,
    });
  }
};

// PATCH or PUT /restoreStream/:id
exports.restoreStream = async (req, res) => {
  try {
    const { id } = req.params;
    const restoredStream = await Stream.findByIdAndUpdate(
      id,
      { isDeleted: false, deletedAt: null },
      { returnDocument: "after", new: true }
    );

    if (!restoredStream) {
      return res.status(404).json({
        success: false,
        message: "Stream not found",
      });
    }

    return res.json({
      success: true,
      message: "Stream restored successfully from trash",
      data: restoredStream,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to restore stream: " + error.message,
    });
  }
};

// ==========================================
// 2. DEGREE CONTROLLERS
// ==========================================

// GET /getAllDegrees
exports.getAllDegrees = async (req, res) => {
  try {
    const { trashed, includeDeleted } = req.query;

    let query = {};
    if (trashed === "true") {
      query = { isDeleted: true };
    } else if (includeDeleted === "true") {
      query = {};
    } else {
      query = { isDeleted: { $ne: true } };
    }

    const degrees = await Degree.find(query)
      .populate("streams", "name code slug")
      .sort({ displayOrder: 1, createdAt: -1 });

    return res.json({
      success: true,
      count: degrees.length,
      data: degrees,
    });
  } catch (error) {
    console.log("Get all degrees error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch degrees",
      error: error.message,
    });
  }
};

// GET /getDegreeById/:id
exports.getDegreeById = async (req, res) => {
  try {
    const { id } = req.params;
    const degree = await Degree.findById(id).populate("streams", "name code slug");

    if (!degree) {
      return res.status(404).json({
        success: false,
        message: "Degree not found",
      });
    }

    return res.json({
      success: true,
      data: degree,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch degree details: " + error.message,
    });
  }
};

// POST /addDegree
exports.addDegree = async (req, res) => {
  try {
    const {
      name,
      shortName,
      slug,
      code,
      level,
      degreeType,
      defaultDuration,
      typicalDuration,
      duration,
      description,
      streams,
      stream,
      displayOrder,
      status,
      createdBy,
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Degree name is required",
      });
    }

    if (!shortName || !shortName.trim()) {
      return res.status(400).json({
        success: false,
        message: "Degree short name (e.g. UG, PG, SS) is required",
      });
    }

    const cleanName = name.trim();
    const cleanShortName = shortName.trim().toUpperCase();
    const cleanCode = (code || cleanShortName).trim().toUpperCase();

    const cleanSlug = slug ? slug.trim().toLowerCase() : await getUniqueSlug(Degree, name);

    let streamList = [];
    if (Array.isArray(streams) && streams.length > 0) {
      streamList = streams;
    } else if (stream) {
      if (mongoose.Types.ObjectId.isValid(stream)) {
        streamList = [stream];
      } else {
        const foundStream = await Stream.findOne({ code: stream.trim().toUpperCase() });
        if (foundStream) {
          streamList = [foundStream._id];
        }
      }
    }

    const durationInput = defaultDuration || typicalDuration || duration || 3;
    const durationObject = parseDuration(durationInput, 3, "years");
    const degreeLevel = normalizeDegreeLevel(level || "undergraduate");

    const newDegree = new Degree({
      name: cleanName,
      shortName: cleanShortName,
      slug: cleanSlug,
      code: cleanCode,
      level: degreeLevel,
      degreeType: degreeType || "professional",
      defaultDuration: durationObject,
      description: description ? description.trim() : "",
      streams: streamList,
      displayOrder: displayOrder ? Number(displayOrder) : 0,
      status: status || "active",
      createdBy: createdBy || null,
    });

    await newDegree.save();
    await newDegree.populate("streams", "name code slug");

    return res.status(201).json({
      success: true,
      message: "Degree added successfully",
      data: newDegree,
    });
  } catch (error) {
    console.log("Add degree error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to add degree",
      error: error.message,
    });
  }
};

// PUT /updateDegree/:id
exports.updateDegree = async (req, res) => {
  try {
    const { id } = req.params;
    const degree = await Degree.findById(id);

    if (!degree) {
      return res.status(404).json({
        success: false,
        message: "Degree not found",
      });
    }

    const {
      name,
      shortName,
      slug,
      code,
      level,
      degreeType,
      defaultDuration,
      typicalDuration,
      duration,
      description,
      streams,
      stream,
      displayOrder,
      status,
    } = req.body;

    if (name) degree.name = name.trim();
    if (shortName) degree.shortName = shortName.trim().toUpperCase();
    if (code !== undefined) degree.code = code.trim().toUpperCase();
    if (slug) degree.slug = slug.trim().toLowerCase();
    if (level) degree.level = normalizeDegreeLevel(level);
    if (degreeType) degree.degreeType = degreeType;
    if (defaultDuration !== undefined || typicalDuration !== undefined || duration !== undefined) {
      const durVal = defaultDuration || typicalDuration || duration;
      degree.defaultDuration = parseDuration(durVal, 3, "years");
    }
    if (description !== undefined) degree.description = description.trim();
    if (displayOrder !== undefined) degree.displayOrder = Number(displayOrder) || 0;
    if (status) degree.status = status;

    if (Array.isArray(streams)) {
      degree.streams = streams;
    } else if (stream) {
      if (mongoose.Types.ObjectId.isValid(stream)) {
        degree.streams = [stream];
      } else {
        const foundStream = await Stream.findOne({ code: stream.trim().toUpperCase() });
        if (foundStream) {
          degree.streams = [foundStream._id];
        }
      }
    }

    await degree.save();

    return res.json({
      success: true,
      message: "Degree updated successfully",
      data: degree,
    });
  } catch (error) {
    console.log("Update degree error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update degree",
      error: error.message,
    });
  }
};

// DELETE /deleteDegree/:id or DELETE /api/degrees/:id
exports.deleteDegree = async (req, res) => {
  try {
    const { id } = req.params;

    const degree = await Degree.findById(id);
    if (!degree) {
      return res.status(404).json({
        success: false,
        message: "Degree not found",
      });
    }

    // Safety checks: check if any Course references this degree
    const relatedCoursesCount = await Course.countDocuments({
      degree: id,
      isDeleted: { $ne: true },
    });
    if (relatedCoursesCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete degree: ${relatedCoursesCount} course(s) reference this degree program. Please reassign or deactivate the courses first, or deactivate this degree.`,
      });
    }

    const applicationCount = await Application.countDocuments({ degree: id });
    if (applicationCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete degree: It is referenced by ${applicationCount} student application(s). Deactivation is recommended to preserve history.`,
      });
    }

    const isHard = req.query.hard === "true";

    if (isHard) {
      await Degree.findByIdAndDelete(id);
      return res.json({
        success: true,
        message: "Degree permanently deleted successfully",
      });
    }

    degree.isDeleted = true;
    degree.deletedAt = new Date();
    await degree.save();

    return res.json({
      success: true,
      message: "Degree moved to trash (soft deleted) successfully",
      data: degree,
    });
  } catch (error) {
    console.log("Delete degree error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete degree",
      error: error.message,
    });
  }
};

// DELETE /hardDeleteDegree/:id
exports.hardDeleteDegree = async (req, res) => {
  try {
    const { id } = req.params;

    const degree = await Degree.findById(id);
    if (!degree) {
      return res.status(404).json({
        success: false,
        message: "Degree not found",
      });
    }

    const relatedCoursesCount = await Course.countDocuments({
      degree: id,
      isDeleted: { $ne: true },
    });
    if (relatedCoursesCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot permanently delete degree: ${relatedCoursesCount} course(s) reference it.`,
      });
    }

    const applicationCount = await Application.countDocuments({ degree: id });
    if (applicationCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot permanently delete degree: ${applicationCount} student application(s) reference it.`,
      });
    }

    await Degree.findByIdAndDelete(id);

    return res.json({
      success: true,
      message: "Degree permanently removed from database",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to permanently delete degree: " + error.message,
    });
  }
};

// PATCH /api/degrees/:id/status or PATCH /updateDegreeStatus/:id
exports.updateDegreeStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const degree = await Degree.findById(id);
    if (!degree) {
      return res.status(404).json({
        success: false,
        message: "Degree not found",
      });
    }

    let targetStatus;
    if (status) {
      const validStatuses = ["active", "inactive"];
      if (!validStatuses.includes(status.toLowerCase().trim())) {
        return res.status(400).json({
          success: false,
          message: "Status must be 'active' or 'inactive'",
        });
      }
      targetStatus = status.toLowerCase().trim();
    } else {
      targetStatus = degree.status === "active" ? "inactive" : "active";
    }

    degree.status = targetStatus;
    await degree.save();

    return res.status(200).json({
      success: true,
      message: `Degree status updated to ${targetStatus}`,
      data: degree,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update degree status: " + error.message,
    });
  }
};

// PATCH or PUT /restoreDegree/:id
exports.restoreDegree = async (req, res) => {
  try {
    const { id } = req.params;
    const restoredDegree = await Degree.findByIdAndUpdate(
      id,
      { isDeleted: false, deletedAt: null },
      { returnDocument: "after", new: true }
    );

    if (!restoredDegree) {
      return res.status(404).json({
        success: false,
        message: "Degree not found",
      });
    }

    return res.json({
      success: true,
      message: "Degree restored successfully from trash",
      data: restoredDegree,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to restore degree: " + error.message,
    });
  }
};

// ==========================================
// 3. COURSE CONTROLLERS
// ==========================================

// GET /getAllCourses or GET /api/courses
exports.getAllCourses = async (req, res) => {
  try {
    const { trashed, includeDeleted, stream, degree, status, search } = req.query;

    let query = {};
    if (trashed === "true") {
      query = { isDeleted: true };
    } else if (includeDeleted === "true") {
      query = {};
    } else {
      query = { isDeleted: { $ne: true } };
    }

    // Filter by Stream
    if (stream && stream.trim()) {
      query.stream = stream.trim();
    }

    // Filter by Degree
    if (degree && degree.trim()) {
      query.degree = degree.trim();
    }

    // Filter by Status
    if (status && status.trim()) {
      query.status = status.trim().toLowerCase();
    }

    // Search by Course Name or Code
    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), "i");
      query.$or = [{ name: searchRegex }, { code: searchRegex }, { description: searchRegex }];
    }

    const courses = await Course.find(query)
      .populate("stream", "name code slug")
      .populate("degree", "name shortName code level")
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      count: courses.length,
      data: courses,
    });
  } catch (error) {
    console.log("Get all courses error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch courses",
      error: error.message,
    });
  }
};

// GET /getCourseById/:id
exports.getCourseById = async (req, res) => {
  try {
    const { id } = req.params;
    const course = await Course.findById(id)
      .populate("stream", "name code slug")
      .populate("degree", "name shortName code level");

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }

    return res.json({
      success: true,
      data: course,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch course details: " + error.message,
    });
  }
};

// POST /addCourse
exports.addCourse = async (req, res) => {
  try {
    const {
      name,
      fullName,
      code,
      slug,
      description,
      stream,
      degree,
      degreeLevel,
      duration,
      typicalDuration,
      eligibility,
      status,
      seo,
      createdBy,
      updatedBy,
    } = req.body;

    const courseTitle = (fullName || name || "").trim();
    const courseCode = (code || name || "").trim().toUpperCase();

    if (!courseTitle && !courseCode) {
      return res.status(400).json({
        success: false,
        message: "Course name and code are required",
      });
    }

    const finalName = courseTitle || courseCode;
    const finalCode = courseCode || finalName.toUpperCase();

    const finalSlug = slug ? slug.trim().toLowerCase() : await getUniqueSlug(Course, finalName);

    let streamId = null;
    if (stream && mongoose.Types.ObjectId.isValid(stream)) {
      streamId = stream;
    } else if (stream) {
      const foundStream = await Stream.findOne({
        $or: [
          { code: stream.trim().toUpperCase() },
          { name: stream.trim() },
          { slug: stream.trim().toLowerCase() },
        ],
      });
      if (foundStream) streamId = foundStream._id;
    }
    if (!streamId) {
      const defaultStream = await Stream.findOne();
      if (defaultStream) streamId = defaultStream._id;
    }

    if (!streamId) {
      return res.status(400).json({
        success: false,
        message: "A valid academic Stream is required for Course",
      });
    }

    let degreeId = null;
    if (degree && mongoose.Types.ObjectId.isValid(degree)) {
      degreeId = degree;
    } else {
      const targetDegree = degree || degreeLevel;
      if (targetDegree) {
        const foundDegree = await Degree.findOne({
          $or: [
            { shortName: targetDegree.trim().toUpperCase() },
            { code: targetDegree.trim().toUpperCase() },
            { name: targetDegree.trim() },
          ],
        });
        if (foundDegree) degreeId = foundDegree._id;
      }
    }
    if (!degreeId) {
      const defaultDegree = await Degree.findOne();
      if (defaultDegree) degreeId = defaultDegree._id;
    }

    if (!degreeId) {
      return res.status(400).json({
        success: false,
        message: "A valid Degree is required for Course",
      });
    }

    const durationInput = duration || typicalDuration || 5.5;
    const durationObject = parseDuration(durationInput, 5.5, "years");

    let eligibilityObject = {
      minimumPercentage: 50,
      requiredSubjects: ["Physics", "Chemistry", "Biology"],
      requiredQualification: "10+2 with PCB",
    };

    if (eligibility && typeof eligibility === "object") {
      eligibilityObject = {
        minimumPercentage: Number(eligibility.minimumPercentage) || 50,
        requiredSubjects: Array.isArray(eligibility.requiredSubjects)
          ? eligibility.requiredSubjects
          : [eligibility.requiredSubjects || "PCB"],
        requiredQualification: eligibility.requiredQualification || "10+2 with PCB",
      };
    } else if (typeof eligibility === "string" && eligibility.trim()) {
      eligibilityObject.requiredQualification = eligibility.trim();
    }

    const newCourse = new Course({
      name: finalName,
      slug: finalSlug,
      code: finalCode,
      description: description ? description.trim() : "",
      stream: streamId,
      degree: degreeId,
      duration: durationObject,
      eligibility: eligibilityObject,
      status: status || "active",
      seo: seo || undefined,
      createdBy: createdBy || null,
      updatedBy: updatedBy || null,
    });

    await newCourse.save();
    await newCourse.populate(["stream", "degree"]);

    return res.status(201).json({
      success: true,
      message: "Course added successfully",
      data: newCourse,
    });
  } catch (error) {
    console.log("Add course error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to add course",
      error: error.message,
    });
  }
};

// PUT /updateCourse/:id
exports.updateCourse = async (req, res) => {
  try {
    const { id } = req.params;
    const course = await Course.findById(id);

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }

    const {
      name,
      fullName,
      code,
      slug,
      description,
      stream,
      degree,
      degreeLevel,
      duration,
      typicalDuration,
      eligibility,
      status,
      seo,
      updatedBy,
    } = req.body;

    if (name || fullName) course.name = (fullName || name).trim();
    if (code !== undefined) course.code = code.trim().toUpperCase();
    if (slug) course.slug = slug.trim().toLowerCase();
    if (description !== undefined) course.description = description.trim();

    if (stream) {
      if (mongoose.Types.ObjectId.isValid(stream)) {
        course.stream = stream;
      } else {
        const foundStream = await Stream.findOne({
          $or: [
            { code: stream.trim().toUpperCase() },
            { name: stream.trim() },
          ],
        });
        if (foundStream) course.stream = foundStream._id;
      }
    }

    if (degree || degreeLevel) {
      const targetDegree = degree || degreeLevel;
      if (mongoose.Types.ObjectId.isValid(targetDegree)) {
        course.degree = targetDegree;
      } else {
        const foundDegree = await Degree.findOne({
          $or: [
            { shortName: targetDegree.trim().toUpperCase() },
            { name: targetDegree.trim() },
          ],
        });
        if (foundDegree) course.degree = foundDegree._id;
      }
    }

    if (duration !== undefined || typicalDuration !== undefined) {
      const fallbackVal = course.duration && course.duration.value ? course.duration.value : 5.5;
      course.duration = parseDuration(duration || typicalDuration, fallbackVal, "years");
    }

    if (eligibility !== undefined) {
      if (typeof eligibility === "object") {
        const prevMin = course.eligibility ? course.eligibility.minimumPercentage : 50;
        const prevSub = course.eligibility ? course.eligibility.requiredSubjects : ["PCB"];
        const prevQual = course.eligibility ? course.eligibility.requiredQualification : "";

        course.eligibility = {
          minimumPercentage: eligibility.minimumPercentage !== undefined ? eligibility.minimumPercentage : prevMin,
          requiredSubjects: eligibility.requiredSubjects !== undefined ? eligibility.requiredSubjects : prevSub,
          requiredQualification: eligibility.requiredQualification !== undefined ? eligibility.requiredQualification : prevQual,
        };
      } else if (typeof eligibility === "string") {
        const prevMin = course.eligibility ? course.eligibility.minimumPercentage : 50;
        const prevSub = course.eligibility ? course.eligibility.requiredSubjects : ["PCB"];

        course.eligibility = {
          minimumPercentage: prevMin,
          requiredSubjects: prevSub,
          requiredQualification: eligibility.trim(),
        };
      }
    }

    if (status) course.status = status;
    if (seo) course.seo = seo;
    if (updatedBy) course.updatedBy = updatedBy;

    await course.save();
    await course.populate(["stream", "degree"]);

    return res.json({
      success: true,
      message: "Course updated successfully",
      data: course,
    });
  } catch (error) {
    console.log("Update course error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update course",
      error: error.message,
    });
  }
};

// DELETE /deleteCourse/:id or DELETE /api/courses/:id
exports.deleteCourse = async (req, res) => {
  try {
    const { id } = req.params;

    const course = await Course.findById(id);
    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }

    // Safety checks: check if any Specialization references this Course
    const relatedSpecializationsCount = await Specialization.countDocuments({
      course: id,
      isDeleted: { $ne: true },
    });
    if (relatedSpecializationsCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete course: ${relatedSpecializationsCount} clinical specialization(s) reference this course. Please remove or deactivate them first, or deactivate this course.`,
      });
    }

    const isHard = req.query.hard === "true";

    if (isHard) {
      await Course.findByIdAndDelete(id);
      return res.json({
        success: true,
        message: "Course permanently deleted successfully",
      });
    }

    course.isDeleted = true;
    course.deletedAt = new Date();
    await course.save();

    return res.json({
      success: true,
      message: "Course moved to trash (soft deleted) successfully",
      data: course,
    });
  } catch (error) {
    console.log("Delete course error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete course",
      error: error.message,
    });
  }
};

// DELETE /hardDeleteCourse/:id
exports.hardDeleteCourse = async (req, res) => {
  try {
    const { id } = req.params;

    const course = await Course.findById(id);
    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }

    const relatedSpecializationsCount = await Specialization.countDocuments({
      course: id,
      isDeleted: { $ne: true },
    });
    if (relatedSpecializationsCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot permanently delete course: ${relatedSpecializationsCount} specialization(s) reference it.`,
      });
    }

    await Course.findByIdAndDelete(id);

    return res.json({
      success: true,
      message: "Course permanently removed from database",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to permanently delete course: " + error.message,
    });
  }
};

// PATCH /api/courses/:id/status or PATCH /updateCourseStatus/:id
exports.updateCourseStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const course = await Course.findById(id);
    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }

    let targetStatus;
    if (status) {
      const validStatuses = ["active", "inactive"];
      if (!validStatuses.includes(status.toLowerCase().trim())) {
        return res.status(400).json({
          success: false,
          message: "Status must be 'active' or 'inactive'",
        });
      }
      targetStatus = status.toLowerCase().trim();
    } else {
      targetStatus = course.status === "active" ? "inactive" : "active";
    }

    course.status = targetStatus;
    await course.save();

    return res.status(200).json({
      success: true,
      message: `Course status updated to ${targetStatus}`,
      data: course,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update course status: " + error.message,
    });
  }
};

// GET /api/courses/:id/specializations
exports.getCourseSpecializations = async (req, res) => {
  try {
    const { id } = req.params;

    const course = await Course.findById(id)
      .populate("stream", "name code slug")
      .populate("degree", "name shortName code level");

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }

    const specializations = await Specialization.find({
      course: id,
      isDeleted: { $ne: true },
    }).sort({ name: 1 });

    return res.status(200).json({
      success: true,
      message: "Course specializations fetched successfully",
      course: {
        _id: course._id,
        name: course.name,
        code: course.code,
        stream: course.stream,
        degree: course.degree,
      },
      count: specializations.length,
      data: specializations,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch course specializations: " + error.message,
    });
  }
};

// PATCH or PUT /restoreCourse/:id
exports.restoreCourse = async (req, res) => {
  try {
    const { id } = req.params;
    const restoredCourse = await Course.findByIdAndUpdate(
      id,
      { isDeleted: false, deletedAt: null },
      { returnDocument: "after", new: true }
    );

    if (!restoredCourse) {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }

    return res.json({
      success: true,
      message: "Course restored successfully from trash",
      data: restoredCourse,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to restore course: " + error.message,
    });
  }
};

// ==========================================
// 4. SPECIALIZATION CONTROLLERS
// ==========================================

// GET /getAllSpecializations or GET /api/specializations
exports.getAllSpecializations = async (req, res) => {
  try {
    const { trashed, includeDeleted, course, status, search } = req.query;

    let query = {};
    if (trashed === "true") {
      query = { isDeleted: true };
    } else if (includeDeleted === "true") {
      query = {};
    } else {
      query = { isDeleted: { $ne: true } };
    }

    // Filter by Parent Course ID
    if (course && course.trim()) {
      query.course = course.trim();
    }

    // Filter by status
    if (status && status.trim()) {
      query.status = status.trim().toLowerCase();
    }

    // Search by specialization name or code
    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), "i");
      query.$or = [{ name: searchRegex }, { code: searchRegex }, { careerOptions: searchRegex }];
    }

    const specializations = await Specialization.find(query)
      .populate({
        path: "course",
        populate: [
          { path: "stream", select: "name code slug" },
          { path: "degree", select: "name shortName code level" },
        ],
      })
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      count: specializations.length,
      data: specializations,
    });
  } catch (error) {
    console.log("Get all specializations error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch specializations",
      error: error.message,
    });
  }
};

// GET /getSpecializationById/:id
exports.getSpecializationById = async (req, res) => {
  try {
    const { id } = req.params;
    const specialization = await Specialization.findById(id).populate({
      path: "course",
      populate: [
        { path: "stream", select: "name code slug" },
        { path: "degree", select: "name shortName code level" },
      ],
    });

    if (!specialization) {
      return res.status(404).json({
        success: false,
        message: "Specialization not found",
      });
    }

    return res.json({
      success: true,
      data: specialization,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch specialization details: " + error.message,
    });
  }
};

// POST /addSpecialization
exports.addSpecialization = async (req, res) => {
  try {
    const {
      name,
      slug,
      code,
      description,
      course,
      applicableCourse,
      duration,
      eligibility,
      careerOptions,
      careerScope,
      department,
      status,
      createdBy,
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Specialization name (e.g. Cardiology, Neurology) is required",
      });
    }

    const cleanName = name.trim();
    const cleanCode = code ? code.trim().toUpperCase() : undefined;

    const cleanSlug = slug ? slug.trim().toLowerCase() : await getUniqueSlug(Specialization, cleanName);

    let courseId = null;
    const targetCourse = course || applicableCourse;

    if (targetCourse && mongoose.Types.ObjectId.isValid(targetCourse)) {
      courseId = targetCourse;
    } else if (targetCourse) {
      const foundCourse = await Course.findOne({
        $or: [
          { code: targetCourse.trim().toUpperCase() },
          { name: targetCourse.trim() },
          { slug: targetCourse.trim().toLowerCase() },
        ],
      });
      if (foundCourse) courseId = foundCourse._id;
    }

    if (!courseId) {
      const defaultCourse = await Course.findOne();
      if (defaultCourse) courseId = defaultCourse._id;
    }

    if (!courseId) {
      return res.status(400).json({
        success: false,
        message: "A valid Course is required for Specialization",
      });
    }

    let careerList = [];
    if (Array.isArray(careerOptions)) {
      careerList = careerOptions.map((item) => String(item).trim()).filter(Boolean);
    } else if (careerScope) {
      careerList = String(careerScope)
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    }

    const durationObject = parseDuration(duration || 3, 3, "years");

    let eligibilityObject = {
      requiredQualification: "MBBS / Post Graduate Degree",
      minimumPercentage: 50,
      requiredSubjects: [],
    };

    if (eligibility && typeof eligibility === "object") {
      eligibilityObject = {
        requiredQualification: eligibility.requiredQualification || "MBBS / Post Graduate Degree",
        minimumPercentage: Number(eligibility.minimumPercentage) || 50,
        requiredSubjects: Array.isArray(eligibility.requiredSubjects) ? eligibility.requiredSubjects : [],
      };
    } else if (typeof eligibility === "string" && eligibility.trim()) {
      eligibilityObject.requiredQualification = eligibility.trim();
    }

    let cleanDescription = description ? description.trim() : "";
    if (department && department.trim()) {
      cleanDescription = cleanDescription
        ? `${cleanDescription} (Dept: ${department.trim()})`
        : `Dept: ${department.trim()}`;
    }

    const newSpecialization = new Specialization({
      name: cleanName,
      slug: cleanSlug,
      code: cleanCode,
      description: cleanDescription,
      course: courseId,
      duration: durationObject,
      eligibility: eligibilityObject,
      careerOptions: careerList,
      status: status || "active",
      createdBy: createdBy || null,
    });

    await newSpecialization.save();
    await newSpecialization.populate({
      path: "course",
      populate: [
        { path: "stream", select: "name code slug" },
        { path: "degree", select: "name shortName code level" },
      ],
    });

    return res.status(201).json({
      success: true,
      message: "Specialization added successfully",
      data: newSpecialization,
    });
  } catch (error) {
    console.log("Add specialization error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to add specialization",
      error: error.message,
    });
  }
};

// PUT /updateSpecialization/:id
exports.updateSpecialization = async (req, res) => {
  try {
    const { id } = req.params;
    const specialization = await Specialization.findById(id);

    if (!specialization) {
      return res.status(404).json({
        success: false,
        message: "Specialization not found",
      });
    }

    const {
      name,
      slug,
      code,
      description,
      course,
      applicableCourse,
      duration,
      eligibility,
      careerOptions,
      careerScope,
      status,
    } = req.body;

    if (name) specialization.name = name.trim();
    if (code !== undefined) specialization.code = code.trim().toUpperCase();
    if (slug) specialization.slug = slug.trim().toLowerCase();
    if (description !== undefined) specialization.description = description.trim();

    const targetCourse = course || applicableCourse;
    if (targetCourse) {
      if (mongoose.Types.ObjectId.isValid(targetCourse)) {
        specialization.course = targetCourse;
      } else {
        const foundCourse = await Course.findOne({
          $or: [
            { code: targetCourse.trim().toUpperCase() },
            { name: targetCourse.trim() },
          ],
        });
        if (foundCourse) specialization.course = foundCourse._id;
      }
    }

    if (duration !== undefined) {
      const fallbackVal =
        specialization.duration && specialization.duration.value
          ? specialization.duration.value
          : 3;
      specialization.duration = parseDuration(duration, fallbackVal, "years");
    }

    if (careerOptions !== undefined) {
      if (Array.isArray(careerOptions)) {
        specialization.careerOptions = careerOptions
          .map((item) => String(item).trim())
          .filter(Boolean);
      }
    } else if (careerScope !== undefined) {
      specialization.careerOptions = String(careerScope)
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    }

    if (eligibility !== undefined) {
      if (typeof eligibility === "object") {
        specialization.eligibility = {
          requiredQualification:
            eligibility.requiredQualification || "MBBS / Post Graduate Degree",
          minimumPercentage: Number(eligibility.minimumPercentage) || 50,
          requiredSubjects: Array.isArray(eligibility.requiredSubjects)
            ? eligibility.requiredSubjects
            : [],
        };
      } else if (typeof eligibility === "string") {
        specialization.eligibility = {
          requiredQualification: eligibility.trim(),
          minimumPercentage: 50,
          requiredSubjects: [],
        };
      }
    }

    if (status) specialization.status = status;

    await specialization.save();
    await specialization.populate({
      path: "course",
      populate: [
        { path: "stream", select: "name code slug" },
        { path: "degree", select: "name shortName code level" },
      ],
    });

    return res.json({
      success: true,
      message: "Specialization updated successfully",
      data: specialization,
    });
  } catch (error) {
    console.log("Update specialization error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update specialization",
      error: error.message,
    });
  }
};

// DELETE /deleteSpecialization/:id or DELETE /api/specializations/:id
exports.deleteSpecialization = async (req, res) => {
  try {
    const { id } = req.params;

    const specialization = await Specialization.findById(id);
    if (!specialization) {
      return res.status(404).json({
        success: false,
        message: "Specialization not found",
      });
    }

    // Safety checks: check if referenced in candidate applications
    const applicationCount = await Application.countDocuments({ specialization: id });
    if (applicationCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete specialization: It is referenced by ${applicationCount} student application(s). Deactivation is recommended to preserve candidate history.`,
      });
    }

    const isHard = req.query.hard === "true";

    if (isHard) {
      await Specialization.findByIdAndDelete(id);
      return res.json({
        success: true,
        message: "Specialization permanently deleted successfully",
      });
    }

    specialization.isDeleted = true;
    specialization.deletedAt = new Date();
    await specialization.save();

    return res.json({
      success: true,
      message: "Specialization moved to trash (soft deleted) successfully",
      data: specialization,
    });
  } catch (error) {
    console.log("Delete specialization error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete specialization",
      error: error.message,
    });
  }
};

// DELETE /hardDeleteSpecialization/:id
exports.hardDeleteSpecialization = async (req, res) => {
  try {
    const { id } = req.params;

    const specialization = await Specialization.findById(id);
    if (!specialization) {
      return res.status(404).json({
        success: false,
        message: "Specialization not found",
      });
    }

    const applicationCount = await Application.countDocuments({ specialization: id });
    if (applicationCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot permanently delete specialization: ${applicationCount} student application(s) reference it.`,
      });
    }

    await Specialization.findByIdAndDelete(id);

    return res.json({
      success: true,
      message: "Specialization permanently removed from database",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to permanently delete specialization: " + error.message,
    });
  }
};

// PATCH /api/specializations/:id/status or PATCH /updateSpecializationStatus/:id
exports.updateSpecializationStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const specialization = await Specialization.findById(id);
    if (!specialization) {
      return res.status(404).json({
        success: false,
        message: "Specialization not found",
      });
    }

    let targetStatus;
    if (status) {
      const validStatuses = ["active", "inactive"];
      if (!validStatuses.includes(status.toLowerCase().trim())) {
        return res.status(400).json({
          success: false,
          message: "Status must be 'active' or 'inactive'",
        });
      }
      targetStatus = status.toLowerCase().trim();
    } else {
      targetStatus = specialization.status === "active" ? "inactive" : "active";
    }

    specialization.status = targetStatus;
    await specialization.save();

    return res.status(200).json({
      success: true,
      message: `Specialization status updated to ${targetStatus}`,
      data: specialization,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update specialization status: " + error.message,
    });
  }
};

// PATCH or PUT /restoreSpecialization/:id
exports.restoreSpecialization = async (req, res) => {
  try {
    const { id } = req.params;
    const restoredSpecialization = await Specialization.findByIdAndUpdate(
      id,
      { isDeleted: false, deletedAt: null },
      { returnDocument: "after", new: true }
    );

    if (!restoredSpecialization) {
      return res.status(404).json({
        success: false,
        message: "Specialization not found",
      });
    }

    return res.json({
      success: true,
      message: "Specialization restored successfully from trash",
      data: restoredSpecialization,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to restore specialization: " + error.message,
    });
  }
};




