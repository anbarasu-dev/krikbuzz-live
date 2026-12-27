const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");
const { authorizeAdmin } = require("../middleware/authMiddleware");

const {
  getDashboardStats,
  getUsers,
  updateUserRole,
  getAdminMatches,
  getAdminMessages,
  deleteAdminMessage
} = require("../controllers/adminController");

// Every route below requires admin authentication.
router.use(protect, authorizeAdmin);

// Dashboard statistics
router.get("/dashboard", getDashboardStats);

// User management
router.get("/users", getUsers);
router.patch("/users/:id/role", updateUserRole);

// Match management
router.get("/matches", getAdminMatches);

// Chat moderation
router.get("/messages", getAdminMessages);
router.delete("/messages/:id", deleteAdminMessage);

module.exports = router;