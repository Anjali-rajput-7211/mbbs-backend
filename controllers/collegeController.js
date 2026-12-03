const { College, University, Course, Application } = require("../models");

// ==========================================
// 1. GET ALL COLLEGES
// GET /getAllColleges or GET /api/colleges
// Supports ?trashed=true or ?includeDeleted=true or ?type= or ?university= or ?status=
// ==========================================
exports.getAllColleges = async (req, res) => {
  try {
    // 1. By default, fetch only active (non-deleted) colleges
    let query = { isDeleted: false };

    // If client asks for soft-deleted colleges in the trash
    if (req.query.trashed === "true") {
      query = { isDeleted: true };
    }

    // If client asks for all colleges (both active and deleted)
    if (req.query.includeDeleted === "true") {
      query = {};
    }

    // Filter by affiliated University ID
    if (req.query.university && req.query.university.trim()) {
      query.university = req.query.university.trim();
    }

    // Filter by Status
    if (req.query.status && req.query.status.trim()) {
      query.status = req.query.status.trim().toLowerCase();
    }

    if (req.query.search && req.query.search.trim()) {
      const searchRegex = new RegExp(req.query.search.trim(), "i");
      query.$or = [
        { name: searchRegex },
        { "location.city": searchRegex },
        { "location.state": searchRegex },
        { ownership: searchRegex },
      ];
    }

    if (req.query.collegeType && req.query.collegeType.trim()) {
      query.collegeType = req.query.collegeType.trim().toLowerCase();
    }

    // 2. Fetch colleges from MongoDB database, populate university reference, newest first
    const colleges = await College.find(query)
      .populate("university", "name shortName slug type")
      .sort({ createdAt: -1 });

    // 3. Format response data cleanly for frontends
    const formatted = colleges.map((col) => ({
      ...col.toObject(),
      city: col.location?.city || "",
      state: col.location?.state || "",
      country: col.location?.country || "India",
      address: col.location?.address || "",
      pincode: col.location?.pincode || "",
      email: col.contact?.email || "",
      phone: col.contact?.phone || "",
      universityName: col.university?.name || "",
    }));

    // 4. Send successful response
    return res.status(200).json({
      success: true,
      message: "Colleges fetched successfully",
      count: formatted.length,
      data: formatted,
    });
  } catch (error) {
    console.error("Get all colleges error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch colleges",
      error: error.message,
    });
  }
};

// ==========================================
// 2. GET SINGLE COLLEGE BY ID
// GET /getCollegeById/:id
// ==========================================
exports.getCollegeById = async (req, res) => {
  try {
    const { id } = req.params;
    const college = await College.findById(id).populate("university");

    if (!college) {
      return res.status(404).json({
        success: false,
        message: "College not found",
      });
    }

    const responseData = {
      ...college.toObject(),
      city: college.location?.city || "",
      state: college.location?.state || "",
      country: college.location?.country || "India",
      address: college.location?.address || "",
      pincode: college.location?.pincode || "",
      email: college.contact?.email || "",
      phone: college.contact?.phone || "",
      universityName: college.university?.name || "",
    };

    return res.status(200).json({
      success: true,
      message: "College details fetched successfully",
      data: responseData,
    });
  } catch (error) {
    console.error("Get college by ID error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch college details",
      error: error.message,
    });
  }
};

// ==========================================
// 3. ADD NEW COLLEGE (CREATE)
// POST /addCollege
// ==========================================
exports.addCollege = async (req, res) => {
  try {
    const {
      name,
      slug,
      logo,
      description,
      university,
      collegeType,
      ownership,
      establishedYear,
      location,
      city,
      state,
      country,
      address,
      pincode,
      coordinates,
      website,
      contact,
      email,
      phone,
      accreditation,
      ranking,
      rating,
      status,
      isVerified,
    } = req.body;

    // 1. Validate inputs
    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "College name is required",
      });
    }

    // 1.1 Verify referenced University existence if specified
    if (university && university.trim()) {
      const foundUniv = await University.findOne({
        _id: university.trim(),
        isDeleted: { $ne: true },
      });
      if (!foundUniv) {
        return res.status(400).json({
          success: false,
          message: "Referenced University was not found or is currently deleted/inactive",
        });
      }
    }

    // 2. Generate slug
    let finalSlug = slug ? slug.trim().toLowerCase() : "";
    if (!finalSlug) {
      finalSlug = name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
    }
    const existingSlug = await College.findOne({ slug: finalSlug, isDeleted: false });
    if (existingSlug) {
      finalSlug = `${finalSlug}-${Date.now().toString().slice(-4)}`;
    }

    // 3. Normalize collegeType according to schema enum
    // enum: ["government", "private", "deemed", "autonomous", "public"]
    let normalizedType = "government";
    if (collegeType) {
      const typeLower = collegeType.toLowerCase().trim();
      if (["government", "private", "deemed", "autonomous", "public"].includes(typeLower)) {
        normalizedType = typeLower;
      }
    }

    // 4. Normalize status according to schema enum
    // enum: ["active", "inactive", "pending"]
    let normalizedStatus = "pending";
    if (status) {
      const statusLower = status.toLowerCase().trim();
      if (["active", "inactive", "pending"].includes(statusLower)) {
        normalizedStatus = statusLower;
      }
    }

    // 5. Structure location
    const finalLocation = {
      address: (location?.address || address || "").trim(),
      city: (location?.city || city || "").trim(),
      state: (location?.state || state || "").trim(),
      country: (location?.country || country || "India").trim(),
      pincode: (location?.pincode || pincode || "").trim(),
      coordinates: {
        latitude: location?.coordinates?.latitude || coordinates?.latitude ? Number(location?.coordinates?.latitude || coordinates?.latitude) : null,
        longitude: location?.coordinates?.longitude || coordinates?.longitude ? Number(location?.coordinates?.longitude || coordinates?.longitude) : null,
      },
    };

    // 6. Structure contact
    const finalContact = {
      email: (contact?.email || email || "").trim().toLowerCase(),
      phone: (contact?.phone || phone || "").trim(),
    };

    // 7. Structure accreditation & ranking arrays
    const finalAccreditation = Array.isArray(accreditation)
      ? accreditation
          .filter((item) => item && (item.name || item.grade))
          .map((item) => ({
            name: item.name ? String(item.name).trim() : "",
            grade: item.grade ? String(item.grade).trim() : "",
            year: item.year ? Number(item.year) : undefined,
          }))
      : [];

    const finalRanking = Array.isArray(ranking)
      ? ranking
          .filter((item) => item && (item.organization || item.rank))
          .map((item) => ({
            organization: item.organization ? String(item.organization).trim() : "",
            rank: item.rank ? Number(item.rank) : undefined,
            year: item.year ? Number(item.year) : undefined,
          }))
      : [];

    // 8. Structure rating
    const finalRating = {
      average: rating?.average ? Number(rating.average) : 0,
      count: rating?.count ? Number(rating.count) : 0,
    };

    // 9. Create new college document
    const newCollege = new College({
      name: name.trim(),
      slug: finalSlug,
      logo: logo ? String(logo).trim() : "",
      description: description ? String(description).trim() : "",
      university: university || null,
      collegeType: normalizedType,
      ownership: ownership ? String(ownership).trim() : "State Government",
      establishedYear: establishedYear ? Number(establishedYear) : null,
      location: finalLocation,
      website: website ? String(website).trim() : "",
      contact: finalContact,
      accreditation: finalAccreditation,
      ranking: finalRanking,
      rating: finalRating,
      status: normalizedStatus,
      isVerified: Boolean(isVerified),
      isDeleted: false,
      deletedAt: null,
    });

    await newCollege.save();

    const populated = await College.findById(newCollege._id).populate("university");

    const responseData = {
      ...populated.toObject(),
      city: populated.location?.city || "",
      state: populated.location?.state || "",
      country: populated.location?.country || "India",
      address: populated.location?.address || "",
      pincode: populated.location?.pincode || "",
      email: populated.contact?.email || "",
      phone: populated.contact?.phone || "",
      universityName: populated.university?.name || "",
    };

    return res.status(201).json({
      success: true,
      message: "Medical college added to directory successfully",
      data: responseData,
    });
  } catch (error) {
    console.error("Add college error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to add college",
      error: error.message,
    });
  }
};

// ==========================================
// 4. UPDATE COLLEGE (UPDATE)
// PUT /updateCollege/:id
// ==========================================
exports.updateCollege = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      slug,
      logo,
      description,
      university,
      collegeType,
      ownership,
      establishedYear,
      location,
      city,
      state,
      country,
      address,
      pincode,
      coordinates,
      website,
      contact,
      email,
      phone,
      accreditation,
      ranking,
      rating,
      status,
      isVerified,
    } = req.body;

    // 1. Find existing college
    const college = await College.findById(id);
    if (!college) {
      return res.status(404).json({
        success: false,
        message: "College not found",
      });
    }

    // 2. Apply updates
    if (name) college.name = name.trim();
    if (slug) college.slug = slug.trim().toLowerCase();
    if (logo !== undefined) college.logo = String(logo).trim();
    if (description !== undefined) college.description = String(description).trim();
    
    // Verify updated university if provided
    if (university !== undefined) {
      if (university && university.trim()) {
        const foundUniv = await University.findOne({
          _id: university.trim(),
          isDeleted: { $ne: true },
        });
        if (!foundUniv) {
          return res.status(400).json({
            success: false,
            message: "Referenced University was not found or is inactive",
          });
        }
        college.university = university.trim();
      } else {
        college.university = null;
      }
    }

    if (collegeType) {
      const typeLower = collegeType.toLowerCase().trim();
      if (["government", "private", "deemed", "autonomous", "public"].includes(typeLower)) {
        college.collegeType = typeLower;
      }
    }
    if (ownership !== undefined) college.ownership = String(ownership).trim();
    if (establishedYear !== undefined && establishedYear !== "") {
      college.establishedYear = Number(establishedYear);
    }
    if (website !== undefined) college.website = String(website).trim();
    if (status) {
      const statusLower = status.toLowerCase().trim();
      if (["active", "inactive", "pending"].includes(statusLower)) {
        college.status = statusLower;
      }
    }
    if (isVerified !== undefined) {
      college.isVerified = Boolean(isVerified);
    }

    // Location
    if (!college.location) college.location = {};
    if (address !== undefined || location?.address !== undefined) {
      college.location.address = (location?.address || address || "").trim();
    }
    if (city !== undefined || location?.city !== undefined) {
      college.location.city = (location?.city || city || "").trim();
    }
    if (state !== undefined || location?.state !== undefined) {
      college.location.state = (location?.state || state || "").trim();
    }
    if (country !== undefined || location?.country !== undefined) {
      college.location.country = (location?.country || country || "India").trim();
    }
    if (pincode !== undefined || location?.pincode !== undefined) {
      college.location.pincode = (location?.pincode || pincode || "").trim();
    }
    if (location?.coordinates || coordinates) {
      college.location.coordinates = {
        latitude: location?.coordinates?.latitude || coordinates?.latitude ? Number(location?.coordinates?.latitude || coordinates?.latitude) : null,
        longitude: location?.coordinates?.longitude || coordinates?.longitude ? Number(location?.coordinates?.longitude || coordinates?.longitude) : null,
      };
    }

    // Contact
    if (!college.contact) college.contact = {};
    if (email !== undefined || contact?.email !== undefined) {
      college.contact.email = (contact?.email || email || "").trim().toLowerCase();
    }
    if (phone !== undefined || contact?.phone !== undefined) {
      college.contact.phone = (contact?.phone || phone || "").trim();
    }

    // Accreditation
    if (Array.isArray(accreditation)) {
      college.accreditation = accreditation
        .filter((item) => item && (item.name || item.grade))
        .map((item) => ({
          name: item.name ? String(item.name).trim() : "",
          grade: item.grade ? String(item.grade).trim() : "",
          year: item.year ? Number(item.year) : undefined,
        }));
    }

    // Ranking
    if (Array.isArray(ranking)) {
      college.ranking = ranking
        .filter((item) => item && (item.organization || item.rank))
        .map((item) => ({
          organization: item.organization ? String(item.organization).trim() : "",
          rank: item.rank ? Number(item.rank) : undefined,
          year: item.year ? Number(item.year) : undefined,
        }));
    }

    // Rating
    if (rating) {
      college.rating = {
        average: rating.average !== undefined ? Number(rating.average) : college.rating?.average || 0,
        count: rating.count !== undefined ? Number(rating.count) : college.rating?.count || 0,
      };
    }

    await college.save();

    const populated = await College.findById(college._id).populate("university");

    const responseData = {
      ...populated.toObject(),
      city: populated.location?.city || "",
      state: populated.location?.state || "",
      country: populated.location?.country || "India",
      address: populated.location?.address || "",
      pincode: populated.location?.pincode || "",
      email: populated.contact?.email || "",
      phone: populated.contact?.phone || "",
      universityName: populated.university?.name || "",
    };

    return res.status(200).json({
      success: true,
      message: "Medical college updated successfully",
      data: responseData,
    });
  } catch (error) {
    console.error("Update college error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update college",
      error: error.message,
    });
  }
};

// ==========================================
// 5. DELETE COLLEGE (SAFE SOFT DELETE BY DEFAULT)
// DELETE /deleteCollege/:id or DELETE /api/colleges/:id
// ==========================================
exports.deleteCollege = async (req, res) => {
  try {
    const { id } = req.params;

    const college = await College.findById(id);
    if (!college) {
      return res.status(404).json({
        success: false,
        message: "College not found",
      });
    }

    // Safety check against candidate applications
    const activeApplicationsCount = await Application.countDocuments({ college: id });
    if (activeApplicationsCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete medical college: It is referenced by ${activeApplicationsCount} student counselling application(s). Deactivation is recommended to preserve candidate history.`,
      });
    }

    const isHard = req.query.hard === "true";

    if (isHard) {
      await College.findByIdAndDelete(id);
      return res.status(200).json({
        success: true,
        message: "College permanently deleted successfully",
      });
    }

    college.isDeleted = true;
    college.deletedAt = new Date();
    await college.save();

    return res.status(200).json({
      success: true,
      message: "College moved to trash (soft deleted) successfully",
      data: college,
    });
  } catch (error) {
    console.error("Delete college error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete college",
      error: error.message,
    });
  }
};

// ==========================================
// 6. PERMANENT / HARD DELETE COLLEGE
// DELETE /hardDeleteCollege/:id
// ==========================================
exports.hardDeleteCollege = async (req, res) => {
  try {
    const { id } = req.params;

    const college = await College.findById(id);
    if (!college) {
      return res.status(404).json({
        success: false,
        message: "College not found",
      });
    }

    const activeApplicationsCount = await Application.countDocuments({ college: id });
    if (activeApplicationsCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot permanently delete: ${activeApplicationsCount} student applications reference this college.`,
      });
    }

    await College.findByIdAndDelete(id);

    return res.status(200).json({
      success: true,
      message: "College permanently removed from database",
    });
  } catch (error) {
    console.error("Hard delete college error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to permanently delete college",
      error: error.message,
    });
  }
};

// ==========================================
// 7. RESTORE SOFT DELETED COLLEGE
// PATCH or PUT /restoreCollege/:id
// ==========================================
exports.restoreCollege = async (req, res) => {
  try {
    const { id } = req.params;
    const restoredCollege = await College.findByIdAndUpdate(
      id,
      { isDeleted: false, deletedAt: null },
      { returnDocument: "after", new: true }
    ).populate("university");

    if (!restoredCollege) {
      return res.status(404).json({
        success: false,
        message: "College not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "College restored successfully from trash",
      data: restoredCollege,
    });
  } catch (error) {
    console.error("Restore college error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to restore college",
      error: error.message,
    });
  }
};

// ==========================================
// 8. UPDATE / TOGGLE COLLEGE STATUS
// PATCH /api/colleges/:id/status or PATCH /updateCollegeStatus/:id
// ==========================================
exports.updateCollegeStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const college = await College.findById(id);
    if (!college) {
      return res.status(404).json({
        success: false,
        message: "College not found",
      });
    }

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
      targetStatus = college.status === "active" ? "inactive" : "active";
    }

    college.status = targetStatus;
    await college.save();

    return res.status(200).json({
      success: true,
      message: `College status updated to ${targetStatus}`,
      data: college,
    });
  } catch (error) {
    console.error("Update college status error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update college status",
      error: error.message,
    });
  }
};

// ==========================================
// 9. GET COURSES OFFERED BY COLLEGE
// GET /api/colleges/:id/courses
// ==========================================
exports.getCollegeCourses = async (req, res) => {
  try {
    const { id } = req.params;

    const college = await College.findById(id).populate("university");
    if (!college) {
      return res.status(404).json({
        success: false,
        message: "College not found",
      });
    }

    // Return active catalog courses with populated Stream and Degree
    const courses = await Course.find({
      isDeleted: { $ne: true },
      status: "active",
    })
      .populate("stream", "name code slug")
      .populate("degree", "name level code")
      .sort({ name: 1 });

    return res.status(200).json({
      success: true,
      message: "College available courses fetched successfully",
      college: {
        _id: college._id,
        name: college.name,
        university: college.university?.name || "",
      },
      count: courses.length,
      data: courses,
    });
  } catch (error) {
    console.error("Get college courses error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch college courses",
      error: error.message,
    });
  }
};
