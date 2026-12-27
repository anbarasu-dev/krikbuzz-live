
const Prediction = require("../models/Prediction");
const Match = require("../models/Match");
const User = require("../models/User");

const settlePredictions = require("../services/predictionSettlement");

// =====================================
// GET DEMO MATCH
// =====================================

const getDemoMatch = async (req, res) => {
  try {
    const match = await Match.collection.findOne({
      matchId: "demo"
    });

    if (!match) {
      return res.status(404).json({
        message: "Demo match not found"
      });
    }

    const teams = (match.teams || []).map(team => team.name);

    return res.status(200).json({
      match: {
        matchId: match.matchId,
        id: match.matchId,
        name: teams.join(" vs "),
        teams,
        status: match.status,
        currentInnings: match.currentInnings,
        score: match.score || 0,
        wickets: match.wickets || 0,
        overs: match.overs || 0,
        battingTeam: match.battingTeam,
        bowlingTeam: match.bowlingTeam,
        target: match.target || null,
        predictionsOpen: match.predictionsOpen === true
      }
    });

  } catch (error) {
    console.error("Get demo match error:", error.message);

    return res.status(500).json({
      message: "Unable to fetch demo match"
    });
  }
};

// =====================================
// SUBMIT PREDICTION
// =====================================

const createPrediction = async (req, res) => {
  try {
    const { matchId, predictedWinner } = req.body;

    if (!matchId || !predictedWinner) {
      return res.status(400).json({
        message: "Match ID and predicted winner are required"
      });
    }

    const match = await Match.collection.findOne({
      matchId
    });

    if (!match) {
      return res.status(404).json({
        message: "Match not found"
      });
    }

    if (
      match.status !== "live" ||
      match.currentInnings !== 1 ||
      match.predictionsOpen !== true ||
      !match.predictionClosesAt ||
      new Date() >= new Date(match.predictionClosesAt)
    ) {
      return res.status(400).json({
        message: "Predictions are closed for this match"
      });
    }

    const teams = (match.teams || []).map(team => team.name);

    if (!teams.includes(predictedWinner)) {
      return res.status(400).json({
        message: "Please select a valid team"
      });
    }

    const prediction = await Prediction.create({
      user: req.user.id,
      matchId,
      matchName: teams.join(" vs "),
      predictedWinner
    });

    return res.status(201).json({
      message: "Prediction submitted successfully",
      prediction
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "You have already predicted for this match"
      });
    }

    console.error("Create prediction error:", error.message);

    return res.status(500).json({
      message: "Unable to submit prediction"
    });
  }
};

// =====================================
// GET MY PREDICTIONS
// =====================================

const getMyPredictions = async (req, res) => {
  try {
    const predictions = await Prediction.find({
      user: req.user.id
    }).sort({
      createdAt: -1
    });

    return res.status(200).json({
      count: predictions.length,
      predictions
    });

  } catch (error) {
    console.error("Get predictions error:", error.message);

    return res.status(500).json({
      message: "Unable to fetch predictions"
    });
  }
};

// =====================================
// GET LEADERBOARD
// =====================================

const getLeaderboard = async (req, res) => {
  try {
    // Settle completed match predictions
    await settlePredictions();

    // Get correct prediction counts
    const wins = await Prediction.aggregate([
      {
        $match: {
          status: "correct"
        }
      },
      {
        $group: {
          _id: "$user",
          correctPredictions: {
            $sum: 1
          }
        }
      }
    ]);

    const winMap = {};

    wins.forEach(item => {
      winMap[item._id.toString()] = item.correctPredictions;
    });

    // Get users sorted by points
    const users = await User.find({
      role: "user"
    })
      .select("name points")
      .sort({
        points: -1,
        name: 1
      })
      .lean();

    // Prepare leaderboard
    const leaderboard = users.map((user, index) => ({
      _id: user._id,
      name: user.name,
      points: user.points || 0,
      correctPredictions: winMap[user._id.toString()] || 0,
      rank: index + 1
    }));

    return res.status(200).json({
      message: "Leaderboard fetched successfully",
      count: leaderboard.length,
      leaderboard
    });

  } catch (error) {
    console.error("Leaderboard error:", error.message);

    return res.status(500).json({
      message: "Unable to fetch leaderboard"
    });
  }
};

// =====================================
// EXPORT CONTROLLERS
// =====================================

module.exports = {
  getDemoMatch,
  createPrediction,
  getMyPredictions,
  getLeaderboard
};
