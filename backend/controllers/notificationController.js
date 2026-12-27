const mongoose = require("mongoose");
const Notification = require("../models/Notification");

// =====================================
// GET NOTIFICATIONS
// =====================================

const getNotifications = async (req, res) => {
  try {
    const requestedLimit = Number(req.query.limit) || 50;

    const limit = Math.min(
      Math.max(requestedLimit, 1),
      100
    );

    const notifications = await Notification.find({
      user: req.user.id
    })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    const unreadCount = await Notification.countDocuments({
      user: req.user.id,
      isRead: false
    });

    res.status(200).json({
      success: true,
      unreadCount,
      count: notifications.length,
      notifications
    });

  } catch (error) {
    console.error("Get notifications error:", error.message);

    res.status(500).json({
      message: "Unable to load notifications"
    });
  }
};

// =====================================
// MARK ONE NOTIFICATION AS READ
// =====================================

const markNotificationRead = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid notification ID"
      });
    }

    const notification = await Notification.findOneAndUpdate(
      {
        _id: id,
        user: req.user.id
      },
      {
        $set: {
          isRead: true
        }
      },
      {
        new: true
      }
    );

    if (!notification) {
      return res.status(404).json({
        message: "Notification not found"
      });
    }

    const unreadCount = await Notification.countDocuments({
      user: req.user.id,
      isRead: false
    });

    res.status(200).json({
      success: true,
      message: "Notification marked as read",
      unreadCount,
      notification
    });

  } catch (error) {
    console.error("Mark notification error:", error.message);

    res.status(500).json({
      message: "Unable to update notification"
    });
  }
};

// =====================================
// MARK ALL AS READ
// =====================================

const markAllNotificationsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      {
        user: req.user.id,
        isRead: false
      },
      {
        $set: {
          isRead: true
        }
      }
    );

    res.status(200).json({
      success: true,
      message: "All notifications marked as read",
      unreadCount: 0
    });

  } catch (error) {
    console.error("Mark all notifications error:", error.message);

    res.status(500).json({
      message: "Unable to update notifications"
    });
  }
};

// =====================================
// CLEAR NOTIFICATION HISTORY
// =====================================

const clearNotifications = async (req, res) => {
  try {
    const result = await Notification.deleteMany({
      user: req.user.id
    });

    res.status(200).json({
      success: true,
      message: "Notification history cleared",
      deletedCount: result.deletedCount
    });

  } catch (error) {
    console.error("Clear notifications error:", error.message);

    res.status(500).json({
      message: "Unable to clear notification history"
    });
  }
};

module.exports = {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  clearNotifications
};