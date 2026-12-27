
const mongoose = require("mongoose");

const ballEventSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      index: true
    },

    matchInstanceId: {
      type: String,
      required: true,
      index: true
    },

    seq: {
      type: Number,
      required: true
    },

    innings: Number,
    over: Number,
    ball: Number,
    overBall: String,
    label: String,

    runs: Number,
    batsmanRuns: Number,
    wicket: Boolean,
    wicketType: String,
    extras: String,

    batsman: String,
    bowler: String,
    commentary: String,

    // Persisted AI-generated commentary
    aiCommentary: {
      type: String,
      default: null
    },

    score: Number,
    wickets: Number,
    overs: Number,

    battingTeam: String,
    target: Number,

    overRuns: Number,
    overWickets: Number
  },
  {
    timestamps: true
  }
);

// A sequence number must be unique within a match.
ballEventSchema.index(
  { matchId: 1, seq: 1 },
  { unique: true }
);

module.exports = mongoose.model("BallEvent", ballEventSchema);
