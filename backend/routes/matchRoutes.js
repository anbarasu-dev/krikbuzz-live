
const express = require("express");
const router = express.Router();

const {
  getMatches,
  getMatchById,
  getMatchBalls,
  getLiveCricketMatches,
  getCricketMatchScorecard,
  simulateMatch
} = require("../controllers/matchController");

const {
  createOverPrediction,
  getMatchLeaderboard
} = require("../controllers/predictionController");

const protect = require("../middleware/authMiddleware");
const {
  authorizeAdmin
} = require("../middleware/authMiddleware");

// CricAPI live matches
router.get("/live", protect, getLiveCricketMatches);

// CricAPI individual match scorecard
router.get("/cricket/:id", protect, getCricketMatchScorecard);

// Admin-only demo simulation
router.post(
  "/:id/simulate",
  protect,
  authorizeAdmin,
  simulateMatch
);

// Persistent ball history
router.get("/:id/balls", protect, getMatchBalls);

// Over-by-over predictions
router.post("/:id/predictions", protect, createOverPrediction);

// Match prediction leaderboard
router.get("/:id/leaderboard", protect, getMatchLeaderboard);

// Existing MongoDB matches
router.get("/", protect, getMatches);
router.get("/:id", protect, getMatchById);

module.exports = router;
