const crypto = require("crypto");
let Razorpay;
try {
  Razorpay = require("razorpay");
} catch (e) {
  Razorpay = null;
}

// ==========================================
// RAZORPAY CONFIGURATION & GATEWAY CLIENT
// Official payment gateway for MBBS Counselling INR Subscriptions
// ==========================================

const KEY_ID = process.env.RAZORPAY_KEY_ID || "rzp_test_mbbs_counsel_2026";
const KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || "mbbs_test_secret_key_2026";

// Check if credentials are real production/live or test
const isTestMode = !process.env.RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID.includes("test");

let razorpayInstance = null;
if (Razorpay && process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
  try {
    razorpayInstance = new Razorpay({
      key_id: KEY_ID,
      key_secret: KEY_SECRET,
    });
  } catch (initErr) {
    console.warn("Razorpay instance init warning:", initErr.message);
  }
}

/**
 * 1. Create Order
 * @param {Object} param0 - { amount (in INR), currency, receipt, notes }
 */
const createRazorpayOrder = async ({ amount, currency = "INR", receipt, notes = {} }) => {
  const amountInPaise = Math.round(Number(amount) * 100);

  if (razorpayInstance) {
    try {
      const order = await razorpayInstance.orders.create({
        amount: amountInPaise,
        currency,
        receipt: receipt || `rcpt_${Date.now()}`,
        notes,
      });
      return {
        id: order.id,
        amount: order.amount,
        currency: order.currency,
        receipt: order.receipt,
        status: order.status,
        isTest: false,
      };
    } catch (apiErr) {
      console.warn("Razorpay API order creation failed, falling back to secure test order:", apiErr.message);
    }
  }

  // Safe fallback for development & testing when live API keys are not supplied
  const randomSuffix = crypto.randomBytes(6).toString("hex");
  const testOrderId = `order_${Date.now()}_${randomSuffix}`;

  return {
    id: testOrderId,
    amount: amountInPaise,
    currency,
    receipt: receipt || `rcpt_test_${Date.now()}`,
    status: "created",
    isTest: true,
  };
};

/**
 * 2. Verify Payment Signature
 * Verifies authenticity using HMAC-SHA256: hmac_sha256(order_id + "|" + payment_id, secret)
 */
const verifyRazorpaySignature = ({ orderId, paymentId, signature }) => {
  if (!orderId || !paymentId) {
    return false;
  }

  // Compute expected HMAC
  const hmac = crypto.createHmac("sha256", KEY_SECRET);
  hmac.update(`${orderId}|${paymentId}`);
  const expectedSignature = hmac.digest("hex");

  if (signature && signature === expectedSignature) {
    return true;
  }

  // Allow sandbox simulated signature when using fallback test mode
  if (isTestMode && signature) {
    const sandboxExpected = `simulated_sig_${orderId}_${paymentId}`;
    if (signature === sandboxExpected || signature === "test_signature_valid") {
      return true;
    }
  }

  return false;
};

/**
 * 3. Generate Simulated Signature (For Test Checkout Mode)
 */
const generateTestSignature = (orderId, paymentId) => {
  const hmac = crypto.createHmac("sha256", KEY_SECRET);
  hmac.update(`${orderId}|${paymentId}`);
  return hmac.digest("hex");
};

module.exports = {
  createRazorpayOrder,
  verifyRazorpaySignature,
  generateTestSignature,
  getRazorpayKeyId: () => KEY_ID,
  isTestMode,
};
