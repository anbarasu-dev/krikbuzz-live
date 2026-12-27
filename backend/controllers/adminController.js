const mongoose = require("mongoose");

const User = require("../models/User");
const Match = require("../models/Match");
const Prediction = require("../models/Prediction");
const ChatMessage = require("../models/ChatMessage");

// Dashboard overview
const getDashboardStats = async (req, res) => {
  try {
    const [
      totalUsers,
      totalMatches,
      liveMatches,
      upcomingMatches,
      completedMatches,
      totalPredictions,
      pendingPredictions,
      totalChatMessages
    ] = await Promise.all([
      User.countDocuments(),
      Match.countDocuments(),
      Match.countDocuments({ status: "live" }),
      Match.countDocuments({ status: "upcoming" }),
      Match.countDocuments({ status: "completed" }),
      Prediction.countDocuments(),
      Prediction.countDocuments({ status: "pending" }),
      ChatMessage.countDocuments()
    ]);

    return res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        totalMatches,
        liveMatches,
        upcomingMatches,
        completedMatches,
        totalPredictions,
        pendingPredictions,
        totalChatMessages
      }
    });
  } catch (error) {
    console.error("Admin dashboard error:", error.message);

    return res.status(500).json({
      message: "Failed to load dashboard statistics"
    });
  }
};

// Get users with search and pagination
const getUsers = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || 10, 1),
      50
    );

    const search = String(req.query.search || "").trim();
    const filter = {};

    if (search) {
      const safeSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      filter.$or = [
        { name: { $regex: safeSearch, $options: "i" } },
        { email: { $regex: safeSearch, $options: "i" } }
      ];
    }

    const [users, totalUsers] = await Promise.all([
      User.find(filter)
        .select("name email role points createdAt")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      User.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      users,
      pagination: {
        page,
        limit,
        totalUsers,
        totalPages: Math.ceil(totalUsers / limit)
      }
    });
  } catch (error) {
    console.error("Admin users error:", error.message);

    return res.status(500).json({
      message: "Failed to load users"
    });
  }
};

// Change a user's role
const updateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid user ID"
      });
    }

    if (!["fan", "user", "admin"].includes(role)) {
      return res.status(400).json({
        message: "Role must be fan, user or admin"
      });
    }

    if (id === req.user.id) {
      return res.status(400).json({
        message: "You cannot change your own admin role"
      });
    }

    const targetUser = await User.findById(id);

    if (!targetUser) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    if (
      targetUser.role === "admin" &&
      role !== "admin"
    ) {
      const adminCount = await User.countDocuments({
        role: "admin"
      });

      if (adminCount <= 1) {
        return res.status(400).json({
          message: "You cannot remove the last admin account"
        });
      }
    }

    targetUser.role = role;
    await targetUser.save();

    return res.status(200).json({
      success: true,
      message: "User role updated successfully",
      user: {
        id: targetUser._id,
        name: targetUser.name,
        email: targetUser.email,
        role: targetUser.role
      }
    });
  } catch (error) {
    console.error("Admin role update error:", error.message);

    return res.status(500).json({
      message: "Failed to update user role"
    });
  }
};

// Get all matches
const getAdminMatches = async (req, res) => {
  try {
    const matches = await Match.find()
      .sort({ updatedAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: matches.length,
      matches
    });
  } catch (error) {
    console.error("Admin matches error:", error.message);

    return res.status(500).json({
      message: "Failed to load matches"
    });
  }
};

// Get chat messages for moderation
const getAdminMessages = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || 20, 1),
      100
    );

    const [messages, totalMessages] = await Promise.all([
      ChatMessage.find()
        .populate("user", "name email role")
        .populate("replyTo", "senderName text")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      ChatMessage.countDocuments()
    ]);

    return res.status(200).json({
      success: true,
      messages,
      pagination: {
        page,
        limit,
        totalMessages,
        totalPages: Math.ceil(totalMessages / limit)
      }
    });
  } catch (error) {
    console.error("Admin messages error:", error.message);

    return res.status(500).json({
      message: "Failed to load chat messages"
    });
  }
};

// Delete a chat message
const deleteAdminMessage = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid message ID"
      });
    }

    const message = await ChatMessage.findByIdAndDelete(id);

    if (!message) {
      return res.status(404).json({
        message: "Chat message not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Chat message deleted successfully",
      deletedMessageId: id
    });
  } catch (error) {
    console.error("Admin message deletion error:", error.message);

    return res.status(500).json({
      message: "Failed to delete chat message"
    });
  }
};

module.exports = {
  getDashboardStats,
  getUsers,
  updateUserRole,
  getAdminMatches,
  getAdminMessages,
  deleteAdminMessage
};