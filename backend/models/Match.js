
const mongoose = require("mongoose");

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      default: "demo"
    },

    team1: {
      name: {
        type: String,
        required: true
      },
      shortName: String,
      score: {
        type: Number,
        default: 0
      },
      wickets: {
        type: Number,
        default: 0
      },
      overs: {
        type: Number,
        default: 0
      }
    },

    team2: {
      name: {
        type: String,
        required: true
      },
      shortName: String,
      score: {
        type: Number,
        default: 0
      },
      wickets: {
        type: Number,
        default: 0
      },
      overs: {
        type: Number,
        default: 0
      }
    },

    format: {
      type: String,
      default: "T20"
    },

    status: {
      type: String,
      enum: ["upcoming", "live", "completed"],
      default: "live"
    },

    // Actual match winner
    winner: {
      type: String,
      default: null
    },

    currentInnings: {
      type: Number,
      default: 1
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Match", matchSchema);
