
const mongoose = require("mongoose");

const reactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    emoji: {
      type: String,
      enum: ["❤️", "😂", "👍", "🔥"],
      required: true
    }
  },
  {
    _id: false
  }
);

const chatMessageSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    senderName: {
      type: String,
      required: true,
      trim: true
    },

    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500
    },

    // Message reactions
    reactions: {
      type: [reactionSchema],
      default: []
    },

    // Reply to another chat message
    replyTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ChatMessage",
      default: null
    },

    // Message edit support
    isEdited: {
      type: Boolean,
      default: false
    },

    editedAt: {
      type: Date,
      default: null
    },

    // Message pin/unpin support
    isPinned: {
      type: Boolean,
      default: false
    },

    pinnedAt: {
      type: Date,
      default: null
    },

    pinnedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("ChatMessage", chatMessageSchema);
