const { University, College, Application } = require("../models");

// ==========================================
// 1. GET ALL UNIVERSITIES
// GET /getAllUniversities
// Supports ?trashed=true / ?includeDeleted=true / ?search=... / ?type=... / ?withColleges=true
// ==========================================
exports.getAllUniversities = async (req, res) => {
  try {
    // 1. Filter deleted vs active records
    let query = { isDeleted: false };

    if (req.query.trashed === "true") {
      query = { isDeleted: true };
    } else if (req.query.includeDeleted === "true") {
      query = {};
    }

    // 2. Optional text search by name or shortName or location
    if (req.query.search && req.query.search.trim()) {
      const searchRegex = new RegExp(req.query.search.trim(), "i");
      query.$or = [
        { name: searchRegex },
        { shortName: searchRegex },
        { "location.city": searchRegex },
        { "location.state": searchRegex },
      ];
    }

    // 3. Optional type filter (central, state, private, deemed, international, other)
    if (req.query.type && req.query.type.trim()) {
      query.type = req.query.type.trim().toLowerCase();
    }

    // 4. Fetch universities, newest first
    const universities = await University.find(query).sort({ createdAt: -1 });

    // 5. Gather affiliated colleges for each university if requested or for count
    const universityIds = universities.map((u) => u._id);
    const affiliatedColleges = await College.find({
      university: { $in: universityIds },
      isDeleted: { $ne: true },
    }).sort({ name: 1 });

    // Map colleges by university ID
    const collegesByUni = {};
    affiliatedColleges.forEach((col) => {
      const uId = col.university ? col.university.toString() : "standalone";
      if (!collegesByUni[uId]) collegesByUni[uId] = [];
      collegesByUni[uId].push(col);
    });

    const formattedUniversities = universities.map((uni) => {
      const uObj = uni.toObject();
      const uniColleges = collegesByUni[uni._id.toString()] || [];
      return {
        ...uObj,
        collegesCount: uniColleges.length,
        colleges: uniColleges, // Nested affiliated colleges
      };
    });

    // 6. Return standard JSON response
    return res.status(200).json({
      success: true,
      message: "Universities fetched successfully",
      count: formattedUniversities.length,
      data: formattedUniversities,
    });
  } catch (error) {
    console.error("Get all universities error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch universities",
      error: error.message,
    });
  }
};

// ==========================================
// 2. GET SINGLE UNIVERSITY BY ID
// GET /getUniversityById/:id
// ==========================================
exports.getUniversityById = async (req, res) => {
  try {
    const { id } = req.params;
    const university = await University.findById(id);

    if (!university) {
      return res.status(404).json({
        success: false,
        message: "University not found",
      });
    }

    // Fetch affiliated colleges for this university
    const affiliatedColleges = await College.find({
      university: id,
      isDeleted: { $ne: true },
    }).sort({ name: 1 });

    const responseData = {
      ...university.toObject(),
      affiliatedColleges: affiliatedColleges,
      collegesCount: affiliatedColleges.length,
    };

    return res.status(200).json({
      success: true,
      message: "University retrieved successfully",
      data: responseData,
    });
  } catch (error) {
    console.error("Get university by ID error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch university details",
      error: error.message,
    });
  }
};

// ==========================================
// 3. ADD NEW UNIVERSITY (CREATE)
// POST /addUniversity
// ==========================================
exports.addUniversity = async (req, res) => {
  try {
    const {
      name,
      shortName,
      slug,
      logo,
      description,
      type,
      establishedYear,
      recognition,
      accreditation,
      location,
      contact,
      website,
      status,
      isVerified,
    } = req.body;

    // 1. Validate required fields
    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "University name is required",
      });
    }

    // 2. Check for duplicate name or slug if provided
    let finalSlug = slug ? slug.trim().toLowerCase() : "";
    if (!finalSlug) {
      finalSlug = name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
    }

    const existingSlug = await University.findOne({ slug: finalSlug, isDeleted: false });
    if (existingSlug) {
      // Append random suffix to prevent unique conflict
      finalSlug = `${finalSlug}-${Date.now().toString().slice(-4)}`;
    }

    // 3. Normalize type and status enums
    const validTypes = ["central", "state", "private", "deemed", "international", "other"];
    let normalizedType = "state";
    if (type && validTypes.includes(type.toLowerCase().trim())) {
      normalizedType = type.toLowerCase().trim();
    }

    const validStatuses = ["active", "inactive", "pending"];
    let normalizedStatus = "pending";
    if (status && validStatuses.includes(status.toLowerCase().trim())) {
      normalizedStatus = status.toLowerCase().trim();
    }

    // 4. Construct location object safely
    const normalizedLocation = {
      address: location?.address ? String(location.address).trim() : "",
      city: location?.city ? String(location.city).trim() : "",
      state: location?.state ? String(location.state).trim() : "",
      country: location?.country ? String(location.country).trim() : "India",
      pincode: location?.pincode ? String(location.pincode).trim() : "",
      coordinates: {
        latitude: location?.coordinates?.latitude ? Number(location.coordinates.latitude) : null,
        longitude: location?.coordinates?.longitude ? Number(location.coordinates.longitude) : null,
      },
    };

    // 5. Construct contact object safely
    const normalizedContact = {
      email: contact?.email ? String(contact.email).trim().toLowerCase() : "",
      phone: contact?.phone ? String(contact.phone).trim() : "",
    };

    // 6. Normalize dynamic arrays (recognition, accreditation)
    const normalizedRecognition = Array.isArray(recognition)
      ? recognition
          .filter((item) => item && (item.name || item.year))
          .map((item) => ({
            name: item.name ? String(item.name).trim() : "",
            year: item.year ? Number(item.year) : undefined,
          }))
      : [];

    const normalizedAccreditation = Array.isArray(accreditation)
      ? accreditation
          .filter((item) => item && (item.name || item.grade))
          .map((item) => ({
            name: item.name ? String(item.name).trim() : "",
            grade: item.grade ? String(item.grade).trim() : "",
            score: item.score ? String(item.score).trim() : "",
            year: item.year ? Number(item.year) : undefined,
          }))
      : [];

    // 7. Create new University record
    const newUniversity = new University({
      name: name.trim(),
      shortName: shortName ? shortName.trim() : "",
      slug: finalSlug,
      logo: logo ? logo.trim() : "",
      description: description ? description.trim() : "",
      type: normalizedType,
      establishedYear: establishedYear ? Number(establishedYear) : null,
      recognition: normalizedRecognition,
      accreditation: normalizedAccreditation,
      location: normalizedLocation,
      contact: normalizedContact,
      website: website ? website.trim() : "",
      status: normalizedStatus,
      isVerified: Boolean(isVerified),
      isDeleted: false,
      deletedAt: null,
    });

    await newUniversity.save();

    return res.status(201).json({
      success: true,
      message: "University added to directory successfully",
      data: newUniversity,
    });
  } catch (error) {
    console.error("Add university error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to create university",
      error: error.message,
    });
  }
};

// ==========================================
// 4. UPDATE UNIVERSITY (UPDATE)
// PUT /updateUniversity/:id
// ==========================================
exports.updateUniversity = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      shortName,
      slug,
      logo,
      description,
      type,
      establishedYear,
      recognition,
      accreditation,
      location,
      contact,
      website,
      status,
      isVerified,
    } = req.body;

    // 1. Find university by ID
    const university = await University.findById(id);
    if (!university) {
      return res.status(404).json({
        success: false,
        message: "University not found",
      });
    }

    // 2. Update scalar fields
    if (name && name.trim()) university.name = name.trim();
    if (shortName !== undefined) university.shortName = shortName.trim();
    if (slug !== undefined && slug.trim()) {
      university.slug = slug.trim().toLowerCase();
    }
    if (logo !== undefined) university.logo = logo.trim();
    if (description !== undefined) university.description = description.trim();

    if (type) {
      const validTypes = ["central", "state", "private", "deemed", "international", "other"];
      if (validTypes.includes(type.toLowerCase().trim())) {
        university.type = type.toLowerCase().trim();
      }
    }

    if (establishedYear !== undefined && establishedYear !== "") {
      university.establishedYear = Number(establishedYear);
    }

    if (status) {
      const validStatuses = ["active", "inactive", "pending"];
      if (validStatuses.includes(status.toLowerCase().trim())) {
        university.status = status.toLowerCase().trim();
      }
    }

    if (isVerified !== undefined) {
      university.isVerified = Boolean(isVerified);
    }

    if (website !== undefined) {
      university.website = website.trim();
    }

    // 3. Update location
    if (location) {
      if (!university.location) university.location = {};
      if (location.address !== undefined) university.location.address = location.address.trim();
      if (location.city !== undefined) university.location.city = location.city.trim();
      if (location.state !== undefined) university.location.state = location.state.trim();
      if (location.country !== undefined) university.location.country = location.country.trim();
      if (location.pincode !== undefined) university.location.pincode = location.pincode.trim();
      if (location.coordinates) {
        university.location.coordinates = {
          latitude: location.coordinates.latitude ? Number(location.coordinates.latitude) : null,
          longitude: location.coordinates.longitude ? Number(location.coordinates.longitude) : null,
        };
      }
    }

    // 4. Update contact
    if (contact) {
      if (!university.contact) university.contact = {};
      if (contact.email !== undefined) university.contact.email = contact.email.trim().toLowerCase();
      if (contact.phone !== undefined) university.contact.phone = contact.phone.trim();
    }

    // 5. Update arrays
    if (Array.isArray(recognition)) {
      university.recognition = recognition
        .filter((item) => item && (item.name || item.year))
        .map((item) => ({
          name: item.name ? String(item.name).trim() : "",
          year: item.year ? Number(item.year) : undefined,
        }));
    }

    if (Array.isArray(accreditation)) {
      university.accreditation = accreditation
        .filter((item) => item && (item.name || item.grade))
        .map((item) => ({
          name: item.name ? String(item.name).trim() : "",
          grade: item.grade ? String(item.grade).trim() : "",
          score: item.score ? String(item.score).trim() : "",
          year: item.year ? Number(item.year) : undefined,
        }));
    }

    await university.save();

    return res.status(200).json({
      success: true,
      message: "University updated successfully",
      data: university,
    });
  } catch (error) {
    console.error("Update university error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update university",
      error: error.message,
    });
  }
};

// ==========================================
// 5. DELETE UNIVERSITY (SOFT DELETE)
// DELETE /deleteUniversity/:id
// ==========================================
// 5. DELETE UNIVERSITY (SAFE SOFT DELETE BY DEFAULT)
// DELETE /deleteUniversity/:id or DELETE /api/universities/:id
// ==========================================
exports.deleteUniversity = async (req, res) => {
  try {
    const { id } = req.params;

    // 1. Verify existence
    const university = await University.findById(id);
    if (!university) {
      return res.status(404).json({
        success: false,
        message: "University not found",
      });
    }

    // 2. Relational Integrity Checks (Prevent accidental removal of referenced universities)
    const affiliatedCollegesCount = await College.countDocuments({
      university: id,
      isDeleted: { $ne: true },
    });
    if (affiliatedCollegesCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete university: ${affiliatedCollegesCount} active medical college(s) are affiliated with this university. Please reassign or deactivate the affiliated colleges first, or deactivate this university instead.`,
      });
    }

    const applicationCount = await Application.countDocuments({ university: id });
    if (applicationCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete university: It is referenced by ${applicationCount} counselling application(s). Deactivation is recommended to preserve candidate history.`,
      });
    }

    // If permanent hard delete requested via query param
    if (req.query.hard === "true") {
      await University.findByIdAndDelete(id);
      return res.status(200).json({
        success: true,
        message: "University permanently removed from database",
      });
    }

    // Standard safe soft delete
    university.isDeleted = true;
    university.deletedAt = new Date();
    await university.save();

    return res.status(200).json({
      success: true,
      message: "University moved to trash successfully",
      data: university,
    });
  } catch (error) {
    console.error("Delete university error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete university",
      error: error.message,
    });
  }
};

// ==========================================
// 6. HARD DELETE UNIVERSITY (SAFE PERMANENT DELETE)
// DELETE /hardDeleteUniversity/:id
// ==========================================
exports.hardDeleteUniversity = async (req, res) => {
  try {
    const { id } = req.params;

    const university = await University.findById(id);
    if (!university) {
      return res.status(404).json({
        success: false,
        message: "University not found",
      });
    }

    // Safety check against child entities
    const affiliatedCollegesCount = await College.countDocuments({
      university: id,
      isDeleted: { $ne: true },
    });
    if (affiliatedCollegesCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot permanently delete: ${affiliatedCollegesCount} affiliated colleges exist. Please deactivate instead.`,
      });
    }

    const applicationCount = await Application.countDocuments({ university: id });
    if (applicationCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot permanently delete: ${applicationCount} student counselling applications exist.`,
      });
    }

    await University.findByIdAndDelete(id);

    return res.status(200).json({
      success: true,
      message: "University permanently deleted from system",
    });
  } catch (error) {
    console.error("Hard delete university error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to permanently delete university",
      error: error.message,
    });
  }
};

// ==========================================
// 7. RESTORE UNIVERSITY
// PATCH/PUT /restoreUniversity/:id
// ==========================================
exports.restoreUniversity = async (req, res) => {
  try {
    const { id } = req.params;
    const university = await University.findById(id);

    if (!university) {
      return res.status(404).json({
        success: false,
        message: "University not found",
      });
    }

    university.isDeleted = false;
    university.deletedAt = null;
    await university.save();

    return res.status(200).json({
      success: true,
      message: "University restored from trash successfully",
      data: university,
    });
  } catch (error) {
    console.error("Restore university error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to restore university",
      error: error.message,
    });
  }
};

// ==========================================
// 8. ACTIVATE / DEACTIVATE UNIVERSITY STATUS
// PATCH /api/universities/:id/status or PATCH /updateUniversityStatus/:id
// ==========================================
exports.updateUniversityStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const university = await University.findById(id);
    if (!university) {
      return res.status(404).json({
        success: false,
        message: "University not found",
      });
    }

    // Determine target status: toggle if not provided, else validate
    let targetStatus;
    if (status) {
      const validStatuses = ["active", "inactive", "pending"];
      if (!validStatuses.includes(status.toLowerCase().trim())) {
        return res.status(400).json({
          success: false,
          message: "Invalid status. Must be active, inactive, or pending",
        });
      }
      targetStatus = status.toLowerCase().trim();
    } else {
      targetStatus = university.status === "active" ? "inactive" : "active";
    }

    university.status = targetStatus;
    await university.save();

    return res.status(200).json({
      success: true,
      message: `University status updated to ${targetStatus}`,
      data: university,
    });
  } catch (error) {
    console.error("Update university status error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update university status",
      error: error.message,
    });
  }
};

// ==========================================
// 9. GET COLLEGES AFFILIATED WITH UNIVERSITY
// GET /api/universities/:id/colleges
// ==========================================
exports.getUniversityColleges = async (req, res) => {
  try {
    const { id } = req.params;

    const university = await University.findById(id);
    if (!university) {
      return res.status(404).json({
        success: false,
        message: "University not found",
      });
    }

    const colleges = await College.find({
      university: id,
      isDeleted: { $ne: true },
    }).sort({ name: 1 });

    return res.status(200).json({
      success: true,
      message: "University affiliated colleges fetched successfully",
      count: colleges.length,
      university: {
        _id: university._id,
        name: university.name,
        type: university.type,
      },
      data: colleges,
    });
  } catch (error) {
    console.error("Get university colleges error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch affiliated colleges",
      error: error.message,
    });
  }
};

// ==========================================
// 10. GET COMPLETE UNIVERSITY HIERARCHY
// GET /api/universities/:id/hierarchy
// ==========================================
exports.getUniversityHierarchy = async (req, res) => {
  try {
    const { id } = req.params;

    const university = await University.findById(id);
    if (!university) {
      return res.status(404).json({
        success: false,
        message: "University not found",
      });
    }

    const colleges = await College.find({
      university: id,
      isDeleted: { $ne: true },
    }).sort({ name: 1 });

    return res.status(200).json({
      success: true,
      message: "University academic hierarchy retrieved successfully",
      data: {
        university,
        affiliatedColleges: colleges,
      },
    });
  } catch (error) {
    console.error("Get university hierarchy error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch university academic hierarchy",
      error: error.message,
    });
  }
};
