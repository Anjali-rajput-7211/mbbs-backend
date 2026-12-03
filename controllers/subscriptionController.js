const { PremiumPlan, Payment, Subscription, User, CounsellingRequest } = require("../models");
const {
  createRazorpayOrder,
  verifyRazorpaySignature,
  generateTestSignature,
  getRazorpayKeyId,
  isTestMode,
} = require("../config/razorpay");

// ==========================================
// 1. GET ACTIVE PLANS (STUDENT & PUBLIC)
// GET /api/subscriptions/plans or /api/plans
// ==========================================
exports.getActivePlans = async (req, res) => {
  try {
    const plans = await PremiumPlan.find({ status: "active" })
      .sort({ sortOrder: 1, price: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: plans.length,
      data: plans,
      keyId: getRazorpayKeyId(),
      isTestMode,
    });
  } catch (error) {
    console.error("Get active plans error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch premium subscription plans",
      error: error.message,
    });
  }
};

// ==========================================
// 2. GET ALL PLANS (ADMIN & SUPERADMIN)
// GET /api/admin/plans
// ==========================================
exports.getAllPlansAdmin = async (req, res) => {
  try {
    const plans = await PremiumPlan.find()
      .populate("createdBy", "name email role")
      .sort({ sortOrder: 1, createdAt: -1 })
      .lean();

    // Attach active subscriber counts for each plan
    const enhancedPlans = await Promise.all(
      plans.map(async (plan) => {
        const subscriberCount = await Subscription.countDocuments({
          plan: plan._id,
          status: "active",
          expiryDate: { $gt: new Date() },
        });
        return {
          ...plan,
          activeSubscribers: subscriberCount,
        };
      })
    );

    return res.status(200).json({
      success: true,
      count: enhancedPlans.length,
      data: enhancedPlans,
    });
  } catch (error) {
    console.error("Admin get plans error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch plans catalogue",
      error: error.message,
    });
  }
};

// ==========================================
// 3. CREATE PLAN (SUPERADMIN ONLY)
// POST /api/admin/plans
// ==========================================
exports.createPlan = async (req, res) => {
  try {
    const {
      name,
      code,
      description,
      price,
      currency,
      durationDays,
      features,
      badge,
      isRecommended,
      status,
      tierLevel,
      sortOrder,
    } = req.body;

    // 1. Validation
    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Plan name is required.",
      });
    }

    if (!code || !code.trim()) {
      return res.status(400).json({
        success: false,
        message: "Unique plan code is required (e.g., basic, premium, premium_plus).",
      });
    }

    const cleanCode = code.trim().toLowerCase().replace(/\s+/g, "_");
    const existing = await PremiumPlan.findOne({ code: cleanCode });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `A plan with code '${cleanCode}' already exists. Please choose a unique code.`,
      });
    }

    if (price === undefined || Number(price) < 0) {
      return res.status(400).json({
        success: false,
        message: "Plan price must be a valid non-negative number.",
      });
    }

    if (!durationDays || Number(durationDays) < 1) {
      return res.status(400).json({
        success: false,
        message: "Duration must be at least 1 day.",
      });
    }

    // 2. Parse features array
    let featuresArray = [];
    if (Array.isArray(features)) {
      featuresArray = features.map((f) => String(f).trim()).filter(Boolean);
    } else if (typeof features === "string") {
      featuresArray = features
        .split("\n")
        .map((f) => f.trim())
        .filter(Boolean);
    }

    // If marked recommended, unmark others
    if (isRecommended) {
      await PremiumPlan.updateMany({}, { isRecommended: false });
    }

    // 3. Create plan
    const newPlan = new PremiumPlan({
      name: name.trim(),
      code: cleanCode,
      description: description ? description.trim() : "",
      price: Number(price),
      currency: currency ? currency.trim().toUpperCase() : "INR",
      durationDays: Number(durationDays),
      features: featuresArray,
      badge: badge ? badge.trim() : "",
      isRecommended: Boolean(isRecommended),
      status: status === "inactive" ? "inactive" : "active",
      tierLevel: Number(tierLevel) || 1,
      sortOrder: Number(sortOrder) || 0,
      createdBy: req.userId || null,
    });

    await newPlan.save();

    return res.status(201).json({
      success: true,
      message: `Premium plan '${newPlan.name}' created successfully.`,
      data: newPlan,
    });
  } catch (error) {
    console.error("Create plan error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to create premium plan",
      error: error.message,
    });
  }
};

// ==========================================
// 4. UPDATE PLAN (SUPERADMIN ONLY)
// PUT /api/admin/plans/:id
// ==========================================
exports.updatePlan = async (req, res) => {
  try {
    const { id } = req.params;
    const plan = await PremiumPlan.findById(id);

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "Premium plan not found.",
      });
    }

    const {
      name,
      description,
      price,
      currency,
      durationDays,
      features,
      badge,
      isRecommended,
      status,
      tierLevel,
      sortOrder,
    } = req.body;

    if (name) plan.name = name.trim();
    if (description !== undefined) plan.description = description.trim();
    if (price !== undefined) {
      if (Number(price) < 0) {
        return res.status(400).json({ success: false, message: "Price cannot be negative." });
      }
      plan.price = Number(price);
    }
    if (currency) plan.currency = currency.trim().toUpperCase();
    if (durationDays !== undefined) {
      if (Number(durationDays) < 1) {
        return res.status(400).json({ success: false, message: "Duration must be at least 1 day." });
      }
      plan.durationDays = Number(durationDays);
    }
    if (features !== undefined) {
      if (Array.isArray(features)) {
        plan.features = features.map((f) => String(f).trim()).filter(Boolean);
      } else if (typeof features === "string") {
        plan.features = features.split("\n").map((f) => f.trim()).filter(Boolean);
      }
    }
    if (badge !== undefined) plan.badge = badge.trim();
    if (status !== undefined) plan.status = status;
    if (tierLevel !== undefined) plan.tierLevel = Number(tierLevel);
    if (sortOrder !== undefined) plan.sortOrder = Number(sortOrder);

    if (isRecommended !== undefined) {
      plan.isRecommended = Boolean(isRecommended);
      if (plan.isRecommended) {
        await PremiumPlan.updateMany({ _id: { $ne: plan._id } }, { isRecommended: false });
      }
    }

    await plan.save();

    return res.status(200).json({
      success: true,
      message: `Premium plan '${plan.name}' updated successfully.`,
      data: plan,
    });
  } catch (error) {
    console.error("Update plan error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update premium plan",
      error: error.message,
    });
  }
};

// ==========================================
// 5. DELETE PLAN (SUPERADMIN ONLY)
// DELETE /api/admin/plans/:id
// ==========================================
exports.deletePlan = async (req, res) => {
  try {
    const { id } = req.params;
    const plan = await PremiumPlan.findById(id);

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "Premium plan not found.",
      });
    }

    // Check if there are active subscriptions on this plan
    const activeSubs = await Subscription.countDocuments({
      plan: plan._id,
      status: "active",
      expiryDate: { $gt: new Date() },
    });

    if (activeSubs > 0) {
      // Soft-archive by toggling status to inactive instead of breaking active students
      plan.status = "inactive";
      await plan.save();
      return res.status(200).json({
        success: true,
        message: `Plan '${plan.name}' has ${activeSubs} active subscriber(s). It has been deactivated and archived instead of permanently deleted.`,
        data: plan,
      });
    }

    await PremiumPlan.findByIdAndDelete(id);

    return res.status(200).json({
      success: true,
      message: `Premium plan '${plan.name}' deleted successfully.`,
    });
  } catch (error) {
    console.error("Delete plan error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete premium plan",
      error: error.message,
    });
  }
};

// ==========================================
// 6. CREATE PAYMENT ORDER (STUDENT)
// POST /api/subscriptions/create-order
// ==========================================
exports.createPaymentOrder = async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please sign in as a student.",
      });
    }

    const { planId, counsellingRequestId } = req.body;

    if (!planId) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid premium subscription plan.",
      });
    }

    // 1. Fetch authoritative plan details from database (Never trust frontend price)
    const plan = await PremiumPlan.findById(planId);
    if (!plan || plan.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Selected premium plan is not available or has been deactivated.",
      });
    }

    // 2. Fetch logged-in student user
    const student = await User.findById(req.userId);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student account not found.",
      });
    }

    // 3. Create Gateway Order
    const receiptId = `rcpt_${Date.now().toString().slice(-6)}_${student._id.toString().slice(-4)}`;
    const gatewayOrder = await createRazorpayOrder({
      amount: plan.price,
      currency: plan.currency || "INR",
      receipt: receiptId,
      notes: {
        studentId: student._id.toString(),
        studentEmail: student.email,
        planCode: plan.code,
        counsellingRequestId: counsellingRequestId || "",
      },
    });

    // 4. Save Payment record in MongoDB with 'created' status
    const payment = new Payment({
      student: student._id,
      plan: plan._id,
      counsellingRequest: counsellingRequestId || null,
      amount: plan.price,
      currency: plan.currency || "INR",
      orderId: gatewayOrder.id,
      receipt: receiptId,
      gateway: gatewayOrder.isTest ? "test_sandbox" : "razorpay",
      paymentStatus: "created",
      notes: {
        planName: plan.name,
        durationDays: plan.durationDays,
      },
    });

    await payment.save();

    return res.status(200).json({
      success: true,
      message: "Payment order initiated successfully.",
      data: {
        orderId: gatewayOrder.id,
        amount: gatewayOrder.amount, // in paise
        displayAmount: plan.price, // in INR
        currency: gatewayOrder.currency,
        keyId: getRazorpayKeyId(),
        isTestMode: gatewayOrder.isTest,
        plan: {
          id: plan._id,
          name: plan.name,
          code: plan.code,
          price: plan.price,
          durationDays: plan.durationDays,
        },
        student: {
          name: student.name,
          email: student.email,
          phone: student.phone,
        },
      },
    });
  } catch (error) {
    console.error("Create payment order error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to initiate payment order",
      error: error.message,
    });
  }
};

// ==========================================
// 7. VERIFY PAYMENT & ACTIVATE PREMIUM (STUDENT)
// POST /api/subscriptions/verify-payment
// ==========================================
exports.verifyPayment = async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const { orderId, paymentId, signature, counsellingRequestId } = req.body;

    if (!orderId || !paymentId) {
      return res.status(400).json({
        success: false,
        message: "Missing order ID or payment transaction ID.",
      });
    }

    // 1. Locate matching Payment record
    const payment = await Payment.findOne({ orderId }).populate("plan");
    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment order record not found in system.",
      });
    }

    // Security: Verify user owns this payment order
    if (String(payment.student) !== String(req.userId)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You are not authorized to verify this payment.",
      });
    }

    // 2. Check for duplicate replay attacks (Idempotency)
    if (payment.paymentStatus === "paid") {
      const existingSub = await Subscription.findOne({ payment: payment._id }).populate("plan");
      return res.status(200).json({
        success: true,
        message: "Payment was already verified and subscription is active.",
        data: {
          subscription: existingSub,
          payment,
        },
      });
    }

    // 3. Cryptographic Signature Verification
    const isValidSignature = verifyRazorpaySignature({
      orderId,
      paymentId,
      signature,
    });

    if (!isValidSignature) {
      payment.paymentStatus = "failed";
      payment.failureReason = "Invalid cryptographic signature provided by client";
      await payment.save();

      return res.status(400).json({
        success: false,
        message: "Payment verification failed. Security signature mismatch.",
      });
    }

    // 4. Update Payment record to verified 'paid'
    payment.transactionId = paymentId;
    payment.signature = signature;
    payment.paymentStatus = "paid";
    payment.verifiedAt = new Date();
    if (counsellingRequestId) {
      payment.counsellingRequest = counsellingRequestId;
    }
    await payment.save();

    // 5. Calculate Subscription validity dates
    const plan = payment.plan;
    const durationDays = plan.durationDays || 30;
    const startDate = new Date();
    const expiryDate = new Date(startDate.getTime() + durationDays * 24 * 60 * 60 * 1000);

    // 6. Deactivate any prior active subscriptions for this student to avoid overlapping conflicts
    await Subscription.updateMany(
      { student: req.userId, status: "active" },
      { status: "expired" }
    );

    // 7. Activate new Subscription
    const subscription = new Subscription({
      student: req.userId,
      plan: plan._id,
      counsellingRequest: counsellingRequestId || null,
      payment: payment._id,
      startDate,
      expiryDate,
      status: "active",
      tierLevel: plan.tierLevel || 1,
    });

    await subscription.save();

    // Populate plan for response
    const populatedSub = await Subscription.findById(subscription._id).populate("plan");

    return res.status(200).json({
      success: true,
      message: `Congratulations! ${plan.name} has been activated successfully. Your counselling results are now unlocked.`,
      data: {
        subscription: populatedSub,
        payment,
        counsellingRequestId: counsellingRequestId || null,
      },
    });
  } catch (error) {
    console.error("Verify payment error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to verify payment transaction",
      error: error.message,
    });
  }
};

// ==========================================
// 8. GET LOGGED-IN STUDENT SUBSCRIPTION (STUDENT)
// GET /api/subscriptions/my-subscription
// ==========================================
exports.getMySubscription = async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    // Find active subscription where expiryDate > now
    const now = new Date();
    const activeSub = await Subscription.findOne({
      student: req.userId,
      status: "active",
      expiryDate: { $gt: now },
    })
      .populate("plan")
      .populate("payment", "amount currency transactionId paymentStatus verifiedAt receipt")
      .sort({ expiryDate: -1 });

    // Also get full history
    const history = await Subscription.find({ student: req.userId })
      .populate("plan")
      .populate("payment", "amount currency transactionId paymentStatus verifiedAt receipt")
      .sort({ createdAt: -1 })
      .limit(10);

    let daysRemaining = 0;
    if (activeSub && activeSub.expiryDate) {
      const diffMs = new Date(activeSub.expiryDate).getTime() - now.getTime();
      daysRemaining = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
    }

    return res.status(200).json({
      success: true,
      hasActiveSubscription: Boolean(activeSub),
      data: {
        currentSubscription: activeSub || null,
        daysRemaining,
        isPremium: Boolean(activeSub),
        tierLevel: activeSub ? activeSub.tierLevel : 0,
        history,
      },
    });
  } catch (error) {
    console.error("Get my subscription error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch student subscription profile",
      error: error.message,
    });
  }
};

// ==========================================
// 9. ADMIN: VIEW ALL SUBSCRIBERS
// GET /api/admin/subscriptions
// ==========================================
exports.getAllSubscriptionsAdmin = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 15));
    const skip = (page - 1) * limit;

    const query = {};
    if (req.query.status && req.query.status !== "all") {
      query.status = req.query.status;
    }
    if (req.query.planId && req.query.planId !== "all") {
      query.plan = req.query.planId;
    }

    const total = await Subscription.countDocuments(query);
    const subscriptions = await Subscription.find(query)
      .populate("student", "name email phone")
      .populate("plan", "name code price durationDays tierLevel")
      .populate("payment", "amount currency transactionId gateway paymentStatus receipt verifiedAt")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    return res.status(200).json({
      success: true,
      total,
      page,
      pages: Math.ceil(total / limit),
      count: subscriptions.length,
      data: subscriptions,
    });
  } catch (error) {
    console.error("Admin subscriptions error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch subscribers ledger",
      error: error.message,
    });
  }
};

// ==========================================
// 10. ADMIN: VIEW ALL PAYMENTS
// GET /api/admin/payments
// ==========================================
exports.getAllPaymentsAdmin = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 15));
    const skip = (page - 1) * limit;

    const query = {};
    if (req.query.paymentStatus && req.query.paymentStatus !== "all") {
      query.paymentStatus = req.query.paymentStatus;
    }

    const total = await Payment.countDocuments(query);
    const payments = await Payment.find(query)
      .populate("student", "name email phone")
      .populate("plan", "name code price")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    // Summary stats
    const totalRevenueAgg = await Payment.aggregate([
      { $match: { paymentStatus: "paid" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]);
    const totalRevenue = totalRevenueAgg[0]?.total || 0;

    return res.status(200).json({
      success: true,
      total,
      page,
      pages: Math.ceil(total / limit),
      totalRevenue,
      count: payments.length,
      data: payments,
    });
  } catch (error) {
    console.error("Admin payments error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch payments ledger",
      error: error.message,
    });
  }
};
