
const express = require("express");
const router = express.Router();

const { rateLimit } = require("express-rate-limit");

const {
  forgotPassword,
  verifyOTP,
  resetPassword
} = require("../controllers/passwordResetController");

// Common rate-limit settings
const commonLimitOptions = {
  windowMs: 15 * 60 * 1000,
  standardHeaders: true,
  legacyHeaders: false
};

// OTP request limit
const otpRequestLimiter = rateLimit({
  ...commonLimitOptions,
  limit: 5,
  message: {
    message: "Too many OTP requests. Try again after 15 minutes."
  }
});

// OTP verification limit
const otpVerificationLimiter = rateLimit({
  ...commonLimitOptions,
  limit: 5,
  message: {
    message: "Too many OTP attempts. Try again after 15 minutes."
  }
});

// Password reset limit
const passwordResetLimiter = rateLimit({
  ...commonLimitOptions,
  limit: 5,
  message: {
    message: "Too many password reset requests. Try again after 15 minutes."
  }
});

// Password reset routes
router.post(
  "/forgot-password",
  otpRequestLimiter,
  forgotPassword
);

router.post(
  "/verify-otp",
  otpVerificationLimiter,
  verifyOTP
);

router.post(
  "/reset-password",
  passwordResetLimiter,
  resetPassword
);

module.exports = router;

