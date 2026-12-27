
const Match = require("../models/Match");
const BallEvent = require("../models/BallEvent");

const {
  getLiveMatches,
  getUpcomingMatches,
  getCompletedMatches,
  getMatchScorecard
} = require("../services/cricketApi");

const {
  startSimulator
} = require("../simulator/scoreSimulator");

// =====================================
// GET ALL MATCHES FROM MONGODB
// =====================================

const getMatches = async (req, res) => {
  try {
    const matches = await Match.collection
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    return res.status(200).json({
      count: matches.length,
      matches
    });

  } catch (error) {
    console.error("MongoDB Matches Error:", error.message);

    return res.status(500).json({
      message: "Unable to fetch matches"
    });
  }
};

// =====================================
// GET ONE MATCH FROM MONGODB
// =====================================

const getMatchById = async (req, res) => {
  try {
    const match = await Match.collection.findOne({
      matchId: req.params.id
    });

    if (!match) {
      return res.status(404).json({
        message: "Match not found"
      });
    }

    return res.status(200).json({
      match
    });

  } catch (error) {
    console.error("Match Details Error:", error.message);

    return res.status(500).json({
      message: "Unable to fetch match"
    });
  }
};

// =====================================
// GET STORED BALL HISTORY
// =====================================

const getMatchBalls = async (req, res) => {
  try {
    const matchId = req.params.id;
    const sinceValue = req.query.since ?? "0";

    if (!/^\d+$/.test(String(sinceValue))) {
      return res.status(400).json({
        message: "Invalid sequence number"
      });
    }

    const since = Number(sinceValue);

    if (!Number.isSafeInteger(since)) {
      return res.status(400).json({
        message: "Invalid sequence number"
      });
    }

    const balls = await BallEvent.find({
      matchId,
      seq: { $gt: since }
    })
      .sort({ seq: 1 })
      .lean();

    return res.status(200).json({
      balls
    });

  } catch (error) {
    console.error("Match Balls Error:", error.message);

    return res.status(500).json({
      message: "Unable to fetch ball history"
    });
  }
};

// =====================================
// GET LIVE, UPCOMING AND COMPLETED MATCHES
// =====================================

const getLiveCricketMatches = async (req, res) => {
  try {
    const [
      liveMatches,
      upcomingMatches,
      completedMatches
    ] = await Promise.all([
      getLiveMatches(),
      getUpcomingMatches(),
      getCompletedMatches()
    ]);

    const uniqueMatches = new Map();

    [
      ...liveMatches,
      ...upcomingMatches,
      ...completedMatches
    ].forEach(match => {
      if (match && match.id) {
        uniqueMatches.set(match.id, match);
      }
    });

    const matches = Array.from(uniqueMatches.values());

    return res.status(200).json({
      totalMatches: matches.length,
      liveCount: liveMatches.length,
      upcomingCount: upcomingMatches.length,
      completedCount: completedMatches.length,
      liveMatches,
      upcomingMatches,
      completedMatches,
      matches,
      source: "Real Cricket API"
    });

  } catch (error) {
    console.error(
      "Cricket Matches Controller Error:",
      error.message
    );

    return res.status(500).json({
      message:
        error.message || "Unable to fetch cricket matches",
      source: "Real Cricket API"
    });
  }
};

// =====================================
// GET EXTERNAL MATCH SCORECARD
// =====================================

const getCricketMatchScorecard = async (req, res) => {
  try {
    const matchId = req.params.id;

    if (!matchId) {
      return res.status(400).json({
        message: "Match ID is required"
      });
    }

    const scorecard = await getMatchScorecard(matchId);

    return res.status(200).json({
      message: "Match scorecard fetched successfully",
      scorecard
    });

  } catch (error) {
    console.error(
      "Scorecard Controller Error:",
      error.message
    );

    return res.status(500).json({
      message:
        error.message || "Unable to fetch scorecard"
    });
  }
};

// =====================================
// START DEMO MATCH SIMULATION
// ADMIN ONLY
// =====================================

const simulateMatch = async (req, res) => {
  try {
    const matchId = req.params.id;

    if (matchId !== "demo") {
      return res.status(400).json({
        message: "Only the demo match can be simulated"
      });
    }

    await startSimulator();

    return res.status(200).json({
      message: "Demo match simulator started or already running",
      matchId: "demo"
    });

  } catch (error) {
    console.error(
      "Simulation Controller Error:",
      error.message
    );

    return res.status(500).json({
      message: "Unable to start match simulation"
    });
  }
};

// =====================================
// EXPORT CONTROLLERS
// =====================================

module.exports = {
  getMatches,
  getMatchById,
  getMatchBalls,
  getLiveCricketMatches,
  getCricketMatchScorecard,
  simulateMatch
};
