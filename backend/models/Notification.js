const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    eventId: {
      type: String,
      required: true
    },

    matchId: {
      type: String,
      required: true,
      default: "demo"
    },

    type: {
      type: String,
      enum: [
        "wicket",
        "four",
        "six",
        "innings_break",
        "match_result"
      ],
      required: true
    },

    title: {
      type: String,
      required: true
    },

    message: {
      type: String,
      required: true
    },

    seq: {
      type: Number,
      default: null
    },

    innings: {
      type: Number,
      default: null
    },

    isRead: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

notificationSchema.index(
  { user: 1, eventId: 1 },
  { unique: true }
);

notificationSchema.index({
  user: 1,
  createdAt: -1
});

module.exports = mongoose.model(
  "Notification",
  notificationSchema
);