
const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  getProfile,
  updateProfile,
  changePassword,
  logoutAllDevices
} = require("../controllers/userController");

// Get user profile
router.get("/profile", protect, getProfile);

// Update user profile
router.put("/profile", protect, updateProfile);

// Change password
router.put("/change-password", protect, changePassword);

// Logout from all devices
router.post("/logout-all", protect, logoutAllDevices);

module.exports = router;
