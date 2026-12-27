
const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  getDemoMatch,
  createPrediction,
  getMyPredictions,
  getLeaderboard
} = require("../controllers/predictionController");

// Get demo match
router.get("/match", protect, getDemoMatch);

// Get leaderboard
router.get("/leaderboard", protect, getLeaderboard);

// Submit prediction
router.post("/", protect, createPrediction);

// Get my predictions
router.get("/my", protect, getMyPredictions);

module.exports = router;
