
const mongoose = require("mongoose");

const cricketCacheSchema = new mongoose.Schema(
  {
    cacheKey: {
      type: String,
      required: true,
      unique: true
    },

    data: {
      type: mongoose.Schema.Types.Mixed,
      default: []
    },

    updatedAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model(
  "CricketCache",
  cricketCacheSchema
);
