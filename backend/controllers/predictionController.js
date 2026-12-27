
const Prediction = require("../models/Prediction");
const Match = require("../models/Match");
const User = require("../models/User");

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

    const teams = match.teams
      ? match.teams.map(team => team.name)
      : ["Mumbai Indians", "Royal Challengers"];

    return res.status(200).json({
      match: {
        matchId: match.matchId,
        id: match.matchId,
        matchInstanceId: match.matchInstanceId || null,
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

        predictionsOpen: match.predictionsOpen === true,
        predictionInnings: match.predictionInnings || null,
        predictionOver: match.predictionOver || null,

        matchWinnerPredictionsOpen:
          match.matchWinnerPredictionsOpen === true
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
// SUBMIT MATCH-WINNER PREDICTION
// =====================================

const createPrediction = async (req, res) => {
  try {
    const { matchId, predictedWinner } = req.body;

    if (!matchId || !predictedWinner) {
      return res.status(400).json({
        message: "Match ID and predicted winner are required"
      });
    }

    const match = await Match.collection.findOne({ matchId });

    if (!match) {
      return res.status(404).json({
        message: "Match not found"
      });
    }

    if (
      match.status !== "live" ||
      match.currentInnings !== 1 ||
      match.matchWinnerPredictionsOpen !== true ||
      !match.matchWinnerPredictionClosesAt ||
      new Date() >= new Date(match.matchWinnerPredictionClosesAt)
    ) {
      return res.status(400).json({
        message: "Match-winner predictions are closed"
      });
    }

    const teams = match.teams
      ? match.teams.map(team => team.name)
      : ["Mumbai Indians", "Royal Challengers"];

    if (!teams.includes(predictedWinner)) {
      return res.status(400).json({
        message: "Please select a valid team"
      });
    }

    const prediction = await Prediction.create({
      user: req.user.id,
      matchId,
      matchName: teams.join(" vs "),
      matchInstanceId: match.matchInstanceId || null,
      predictionType: "match_winner",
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
// SUBMIT OVER-RUNS PREDICTION
// =====================================

const createOverPrediction = async (req, res) => {
  try {
    const matchId = req.params.id;
    const { innings, over, bucket } = req.body;

    if (
      !Number.isInteger(innings) ||
      !Number.isInteger(over) ||
      !["0-5", "6-10", "11+"].includes(bucket)
    ) {
      return res.status(400).json({
        message: "Valid innings, over and bucket are required"
      });
    }

    if (
      innings < 1 ||
      innings > 2 ||
      over < 1 ||
      over > 20
    ) {
      return res.status(400).json({
        message: "Invalid innings or over number"
      });
    }

    const match = await Match.collection.findOne({ matchId });

    if (!match) {
      return res.status(404).json({
        message: "Match not found"
      });
    }

    if (
      match.status !== "live" ||
      match.currentInnings !== innings ||
      match.predictionsOpen !== true ||
      match.predictionInnings !== innings ||
      match.predictionOver !== over ||
      !match.matchInstanceId
    ) {
      return res.status(400).json({
        message: "Predictions are closed for this over"
      });
    }

    const teams = match.teams
      ? match.teams.map(team => team.name)
      : ["Mumbai Indians", "Royal Challengers"];

    const prediction = await Prediction.create({
      user: req.user.id,
      matchId,
      matchInstanceId: match.matchInstanceId,
      matchName: teams.join(" vs "),
      predictionType: "over_runs",
      innings,
      over,
      bucket
    });

    return res.status(201).json({
      message: "Over prediction submitted successfully",
      prediction
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "You have already predicted for this over"
      });
    }

    console.error("Over prediction error:", error.message);

    return res.status(500).json({
      message: "Unable to submit over prediction"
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
    }).sort({ createdAt: -1 });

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
// GET GLOBAL LEADERBOARD
// =====================================

const getLeaderboard = async (req, res) => {
  try {
    const wins = await Prediction.aggregate([
      {
        $match: {
          status: "correct"
        }
      },
      {
        $group: {
          _id: "$user",
          correctPredictions: { $sum: 1 }
        }
      }
    ]);

    const winMap = {};

    wins.forEach(item => {
      winMap[item._id.toString()] = item.correctPredictions;
    });

    const users = await User.find({
      role: "user"
    })
      .select("name points")
      .sort({ points: -1, name: 1 })
      .lean();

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
// GET MATCH LEADERBOARD
// =====================================

const getMatchLeaderboard = async (req, res) => {
  try {
    const matchId = req.params.id;

    const match = await Match.collection.findOne({
      matchId
    });

    if (!match) {
      return res.status(404).json({
        message: "Match not found"
      });
    }

    const results = await Prediction.aggregate([
      {
        $match: {
          matchId,
          matchInstanceId: match.matchInstanceId,
          predictionType: "over_runs"
        }
      },
      {
        $group: {
          _id: "$user",
          points: { $sum: "$pointsEarned" },
          correctPredictions: {
            $sum: {
              $cond: [
                { $eq: ["$status", "correct"] },
                1,
                0
              ]
            }
          },
          partialPredictions: {
            $sum: {
              $cond: [
                { $eq: ["$status", "partial"] },
                1,
                0
              ]
            }
          },
          totalPredictions: {
            $sum: {
              $cond: [
                { $ne: ["$status", "pending"] },
                1,
                0
              ]
            }
          }
        }
      },
      {
        $sort: {
          points: -1,
          correctPredictions: -1
        }
      }
    ]);

    const userIds = results.map(item => item._id);

    const users = await User.find({
      _id: { $in: userIds }
    })
      .select("name")
      .lean();

    const userMap = {};

    users.forEach(user => {
      userMap[user._id.toString()] = user.name;
    });

    const leaderboard = results.map((item, index) => ({
      userId: item._id,
      name: userMap[item._id.toString()] || "Fan",
      points: item.points,
      correctPredictions: item.correctPredictions,
      partialPredictions: item.partialPredictions,
      totalPredictions: item.totalPredictions,
      rank: index + 1
    }));

    return res.status(200).json({
      matchId,
      matchInstanceId: match.matchInstanceId,
      count: leaderboard.length,
      leaderboard
    });

  } catch (error) {
    console.error("Match leaderboard error:", error.message);

    return res.status(500).json({
      message: "Unable to fetch match leaderboard"
    });
  }
};

module.exports = {
  getDemoMatch,
  createPrediction,
  createOverPrediction,
  getMyPredictions,
  getLeaderboard,
  getMatchLeaderboard
};
