
const ChatMessage = require("../models/ChatMessage");
const User = require("../models/User");

const {
  moderateChatMessage
} = require("../services/chatModerationService");

const {
  checkChatRateLimit
} = require("../services/chatRateLimitService");

// Get recent chat messages
const getChatMessages = async (req, res) => {
  try {
    const messages = await ChatMessage.find()
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    messages.reverse();

    return res.status(200).json({
      message: "Chat messages fetched successfully",
      count: messages.length,
      messages
    });

  } catch (error) {
    console.error("Chat history error:", error.message);

    return res.status(500).json({
      message: "Unable to fetch chat messages"
    });
  }
};

// Send chat message through REST API
const sendChatMessage = async (req, res) => {
  try {
    const { text } = req.body;

    if (
      typeof text !== "string" ||
      !text.trim() ||
      text.trim().length > 500
    ) {
      return res.status(400).json({
        message: "Message must contain 1 to 500 characters"
      });
    }

    const userId =
      req.user.id ||
      req.user._id ||
      req.user.userId;

    if (!userId) {
      return res.status(401).json({
        message: "User authentication required"
      });
    }

    // Fetch actual user from MongoDB
    const user = await User.findById(userId).select("name");

    if (!user) {
      return res.status(401).json({
        message: "User not found"
      });
    }

    // Shared REST + WebSocket rate limit
    const rateLimit = checkChatRateLimit(user._id);

    if (!rateLimit.allowed) {
      const retryAfterSeconds = Math.ceil(
        rateLimit.retryAfterMs / 1000
      );

      res.set("Retry-After", String(retryAfterSeconds));

      return res.status(429).json({
        message: "Too many messages. Please wait before sending again.",
        retryAfterMs: rateLimit.retryAfterMs
      });
    }

    // AI moderation
    const isSafe = await moderateChatMessage(text.trim());

    if (!isSafe) {
      return res.status(422).json({
        message: "Message blocked by chat moderation"
      });
    }

    // Save message
    const chatMessage = await ChatMessage.create({
      user: user._id,
      senderName: user.name,
      text: text.trim(),
      reactions: [],
      replyTo: null,
      isPinned: false,
      pinnedAt: null,
      pinnedBy: null
    });

    return res.status(201).json({
      message: "Chat message sent successfully",
      chatMessage
    });

  } catch (error) {
    console.error("Chat send error:", error.message);

    if (
      error.message === "GEMINI_API_KEY is missing" ||
      error.message.includes("GoogleGenAI")
    ) {
      return res.status(503).json({
        message: "Chat moderation is unavailable"
      });
    }

    return res.status(500).json({
      message: "Unable to send chat message"
    });
  }
};

module.exports = {
  getChatMessages,
  sendChatMessage
};

