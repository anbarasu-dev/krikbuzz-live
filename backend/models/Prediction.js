
const mongoose = require("mongoose");

const predictionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    matchId: {
      type: String,
      required: true,
      trim: true
    },

    // Identifies each individual demo match cycle.
    matchInstanceId: {
      type: String,
      default: null
    },

    matchName: {
      type: String,
      required: true
    },

    predictionType: {
      type: String,
      enum: ["match_winner", "over_runs"],
      default: "match_winner"
    },

    predictedWinner: {
      type: String,
      trim: true,
      default: null
    },

    actualWinner: {
      type: String,
      default: null
    },

    innings: {
      type: Number,
      min: 1,
      max: 2,
      default: null
    },

    over: {
      type: Number,
      min: 1,
      max: 20,
      default: null
    },

    bucket: {
      type: String,
      enum: ["0-5", "6-10", "11+"],
      default: null
    },

    actualRuns: {
      type: Number,
      min: 0,
      default: null
    },

    actualBucket: {
      type: String,
      enum: ["0-5", "6-10", "11+"],
      default: null
    },

    status: {
      type: String,
      enum: ["pending", "correct", "partial", "incorrect"],
      default: "pending"
    },

    pointsEarned: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  { timestamps: true }
);

// One match-winner prediction per user per match.
predictionSchema.index(
  {
    user: 1,
    matchId: 1,
    predictionType: 1
  },
  {
    unique: true,
    partialFilterExpression: {
      predictionType: "match_winner"
    }
  }
);

// One over prediction per user per over per match instance.
predictionSchema.index(
  {
    user: 1,
    matchId: 1,
    matchInstanceId: 1,
    innings: 1,
    over: 1,
    predictionType: 1
  },
  {
    unique: true,
    partialFilterExpression: {
      predictionType: "over_runs"
    }
  }
);

module.exports = mongoose.model("Prediction", predictionSchema);
