const nodemailer = require("nodemailer");

// ==========================================
// EMAIL TRANSPORT SETUP (BEGINNER FRIENDLY)
// Sends OTP emails using Gmail service
// ==========================================
const mailer = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// Helper to send OTP email to candidate
const sendOtpEmail = async (email, name, otp) => {
  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: email,
    subject: "MBBS Counselling - Verification OTP",
    text: `Hello ${name || "User"}, your OTP is ${otp}. It will expire in 5 minutes.`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; padding: 20px;">
        <h2>Email Verification</h2>
        <p>Hello <b>${name || "User"}</b>,</p>
        <p>Your one-time verification code is:</p>
        <h1 style="color: #2563eb; letter-spacing: 4px;">${otp}</h1>
        <p>This OTP will expire in <b>5 minutes</b>.</p>
        <p>Please do not share this OTP with anyone.</p>
      </div>
    `,
  };

  return mailer.sendMail(mailOptions);
};

module.exports = {
  mailer,
  sendOtpEmail,
};
