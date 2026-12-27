const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  getMatchAnalytics
} = require("../controllers/analyticsController");

router.get("/:matchId", protect, getMatchAnalytics);

module.exports = router;