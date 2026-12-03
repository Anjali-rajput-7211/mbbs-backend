const mongoose = require("mongoose");
const { ContactMessage } = require("../models");

// ==========================================
// 1. SUBMIT CONTACT US FORM (PUBLIC)
// POST /api/contacts or POST /api/contact
// ==========================================
exports.submitContactMessage = async (req, res) => {
  try {
    const { name, email, phone, description, message } = req.body;

    // 1. Validate Candidate Full Name
    const rawName = typeof name === "string" ? name.trim() : "";
    if (!rawName) {
      return res.status(400).json({
        success: false,
        message: "Full name is required.",
      });
    }
    if (rawName.length < 2 || rawName.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Name must be between 2 and 100 characters.",
      });
    }

    // 2. Validate Email Address
    const rawEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!rawEmail) {
      return res.status(400).json({
        success: false,
        message: "Email address is required.",
      });
    }
    if (!emailRegex.test(rawEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    // 3. Validate Phone Number (supports standard Indian and international formats)
    const rawPhone = typeof phone === "string" ? phone.trim() : String(phone || "").trim();
    if (!rawPhone) {
      return res.status(400).json({
        success: false,
        message: "Phone number is required.",
      });
    }
    // Allow digits, optional leading +, spaces, parentheses, hyphens (minimum 7 to 15 digits)
    const phoneValidRegex = /^[+]?[(]?[0-9]{1,4}[)]?[-\s./0-9]{6,15}$/;
    const digitsOnly = rawPhone.replace(/\D/g, "");
    if (!phoneValidRegex.test(rawPhone) || digitsOnly.length < 7 || digitsOnly.length > 15) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid phone number with 7 to 15 digits.",
      });
    }

    // 4. Validate Description / Message
    const rawDescription = typeof description === "string" && description.trim()
      ? description.trim()
      : typeof message === "string" && message.trim()
      ? message.trim()
      : "";

    if (!rawDescription) {
      return res.status(400).json({
        success: false,
        message: "Description is required. Please explain your question or issue.",
      });
    }
    if (rawDescription.length < 10) {
      return res.status(400).json({
        success: false,
        message: "Description must be at least 10 characters long.",
      });
    }
    if (rawDescription.length > 2000) {
      return res.status(400).json({
        success: false,
        message: "Description cannot exceed 2000 characters.",
      });
    }

    // 5. Generate Unique Ticket ID
    const currentYear = new Date().getFullYear();
    const randomSuffix = Math.floor(100000 + Math.random() * 900000);
    const ticketId = `TKT-${currentYear}-${randomSuffix}`;

    // 6. Persist to MongoDB (Strictly ignore any client-supplied status or admin fields)
    const newSubmission = await ContactMessage.create({
      ticketId,
      name: rawName,
      email: rawEmail,
      phone: rawPhone,
      description: rawDescription,
      message: rawDescription,
      subject: rawDescription.length > 50 ? rawDescription.substring(0, 47) + "..." : rawDescription,
      category: req.body.category || "General Inquiry",
      status: "new",
    });

    return res.status(201).json({
      success: true,
      message: `Your inquiry has been submitted successfully. Support Ticket ID: ${ticketId}`,
      data: newSubmission,
    });
  } catch (error) {
    console.error("Submit contact inquiry error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to submit contact message. Please try again later.",
      error: error.message,
    });
  }
};

// ==========================================
// 2. GET ALL CONTACT SUBMISSIONS (ADMIN / DESK)
// GET /api/contacts or GET /api/contact
// ==========================================
exports.getAllContactMessages = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const { search, status } = req.query;
    const filter = {};

    // Status filter
    if (status && status !== "all") {
      filter.status = status;
    }

    // Search filter across name, email, phone, ticketId, description
    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), "i");
      filter.$or = [
        { name: searchRegex },
        { email: searchRegex },
        { phone: searchRegex },
        { ticketId: searchRegex },
        { description: searchRegex },
        { message: searchRegex },
        { subject: searchRegex },
      ];
    }

    const [total, contacts] = await Promise.all([
      ContactMessage.countDocuments(filter),
      ContactMessage.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    const totalPages = Math.ceil(total / limit) || 1;

    return res.status(200).json({
      success: true,
      message: "Contact submissions retrieved successfully",
      data: contacts,
      pagination: {
        total,
        page,
        limit,
        totalPages,
      },
    });
  } catch (error) {
    console.error("Get contact messages error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch contact inquiries",
      error: error.message,
    });
  }
};

// ==========================================
// 3. GET SINGLE CONTACT SUBMISSION DETAILS
// GET /api/contacts/:id or GET /api/contact/:id
// ==========================================
exports.getContactById = async (req, res) => {
  try {
    const { id } = req.params;

    // 1. Validate MongoDB ObjectId
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid contact ID parameter format.",
      });
    }

    // 2. Fetch Contact Record
    const contact = await ContactMessage.findById(id).lean();
    if (!contact) {
      return res.status(404).json({
        success: false,
        message: "Contact submission not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Contact inquiry details retrieved successfully",
      data: contact,
    });
  } catch (error) {
    console.error("Get contact details error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve contact details",
      error: error.message,
    });
  }
};

// ==========================================
// 4. UPDATE CONTACT STATUS
// PATCH /api/contacts/:id/status
// ==========================================
exports.updateContactStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid contact ID format.",
      });
    }

    const validStatuses = ["new", "in_progress", "resolved", "closed"];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${validStatuses.join(", ")}`,
      });
    }

    const updateData = { status };
    if (status === "resolved" || status === "closed") {
      updateData.resolvedAt = new Date();
    }

    const updated = await ContactMessage.findByIdAndUpdate(
      id,
      updateData,
      { returnDocument: "after", new: true }
    );
    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Contact submission not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Contact status updated to '${status}'.`,
      data: updated,
    });
  } catch (error) {
    console.error("Update contact status error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update contact status",
      error: error.message,
    });
  }
};

// ==========================================
// 5. DELETE CONTACT SUBMISSION
// DELETE /api/contacts/:id
// ==========================================
exports.deleteContactMessage = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid contact ID format.",
      });
    }

    const deleted = await ContactMessage.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Contact submission not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Contact inquiry deleted successfully.",
      data: { id: deleted._id },
    });
  } catch (error) {
    console.error("Delete contact error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete contact inquiry",
      error: error.message,
    });
  }
};
