const express = require("express");
const router = express.Router();
const subscriptionController = require("../controllers/subscriptionController");
const { verifyToken, requirePermission } = require("../middlewares/authMiddleware");

// ==========================================
// 1. PUBLIC / STUDENT PLAN ENDPOINTS
// ==========================================
// Catalog of active subscription plans
router.get("/api/subscriptions/plans", subscriptionController.getActivePlans);
router.get("/api/plans", subscriptionController.getActivePlans);

// Student subscription profile
router.get(
  "/api/subscriptions/my-subscription",
  verifyToken,
  subscriptionController.getMySubscription
);
router.get(
  "/api/my-subscription",
  verifyToken,
  subscriptionController.getMySubscription
);

// Payment order initialization (Razorpay Order creation)
router.post(
  "/api/subscriptions/create-order",
  verifyToken,
  subscriptionController.createPaymentOrder
);

// Payment signature verification & premium entitlement activation
router.post(
  "/api/subscriptions/verify-payment",
  verifyToken,
  subscriptionController.verifyPayment
);

// ==========================================
// 2. ADMIN & SUPERADMIN PLAN MANAGEMENT
// Dynamic RBAC Protection
// ==========================================
// View plans catalogue
router.get(
  "/api/admin/plans",
  verifyToken,
  requirePermission("premiumPlans.view"),
  subscriptionController.getAllPlansAdmin
);

// SuperAdmin: Create new premium plan
router.post(
  "/api/admin/plans",
  verifyToken,
  requirePermission("premiumPlans.create"),
  subscriptionController.createPlan
);

// SuperAdmin: Update plan
router.put(
  "/api/admin/plans/:id",
  verifyToken,
  requirePermission("premiumPlans.edit"),
  subscriptionController.updatePlan
);

// SuperAdmin: Delete or archive plan
router.delete(
  "/api/admin/plans/:id",
  verifyToken,
  requirePermission("premiumPlans.delete"),
  subscriptionController.deletePlan
);

// ==========================================
// 3. ADMIN SUBSCRIBERS & PAYMENTS LEDGER
// ==========================================
router.get(
  "/api/admin/subscriptions",
  verifyToken,
  requirePermission("subscriptions.view"),
  subscriptionController.getAllSubscriptionsAdmin
);

router.get(
  "/api/admin/payments",
  verifyToken,
  requirePermission("payments.view"),
  subscriptionController.getAllPaymentsAdmin
);

module.exports = router;
