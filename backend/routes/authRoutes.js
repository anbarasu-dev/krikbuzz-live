
const express = require("express");
const router = express.Router();

const { rateLimit } = require("express-rate-limit");

const {
  signup,
  login,
  getMe
} = require("../controllers/authController");

const protect = require("../middleware/authMiddleware");

// Login protection: 5 attempts per 15 minutes
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Too many login attempts. Try again after 15 minutes."
  }
});

// Signup protection: 5 attempts per 15 minutes
const signupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Too many signup attempts. Try again after 15 minutes."
  }
});

// Signup
router.post("/signup", signupLimiter, signup);

// Login
router.post("/login", loginLimiter, login);

// Verify login token
router.get("/me", protect, getMe);

module.exports = router;

