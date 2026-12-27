
const mongoose = require("mongoose");

const pollSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      index: true
    },

    question: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    },

    options: [
      {
        text: {
          type: String,
          required: true,
          trim: true
        },
        votes: {
          type: Number,
          default: 0
        }
      }
    ],

    voters: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
      }
    ],

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    isActive: {
      type: Boolean,
      default: true
    },

    expiresAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Poll", pollSchema);
