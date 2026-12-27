
const User = require("../models/User");
const bcrypt = require("bcryptjs");

// Get user profile
const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .select("name email role points createdAt updatedAt");

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    return res.status(200).json({
      message: "Profile fetched successfully",
      user
    });

  } catch (error) {
    console.error("Get profile error:", error.message);

    return res.status(500).json({
      message: "Unable to fetch profile"
    });
  }
};

// Update user profile
const updateProfile = async (req, res) => {
  try {
    const { name } = req.body;

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        message: "Valid name is required"
      });
    }

    const cleanName = name.trim();

    if (cleanName.length < 2 || cleanName.length > 100) {
      return res.status(400).json({
        message: "Name must contain 2 to 100 characters"
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        $set: {
          name: cleanName
        }
      },
      {
        new: true,
        runValidators: true
      }
    ).select("name email role points createdAt updatedAt");

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    return res.status(200).json({
      message: "Profile updated successfully",
      user
    });

  } catch (error) {
    console.error("Update profile error:", error.message);

    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: "Invalid profile information"
      });
    }

    return res.status(500).json({
      message: "Unable to update profile"
    });
  }
};

// Change password
const changePassword = async (req, res) => {
  try {
    const {
      currentPassword,
      newPassword,
      confirmPassword
    } = req.body;

    if (
      typeof currentPassword !== "string" ||
      typeof newPassword !== "string" ||
      typeof confirmPassword !== "string" ||
      !currentPassword ||
      !newPassword ||
      !confirmPassword
    ) {
      return res.status(400).json({
        message: "Please fill in all password fields"
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        message: "New password must be at least 6 characters"
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        message: "New passwords do not match"
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        message: "New password must be different"
      });
    }

    // Password is excluded by default in User model
    const user = await User.findById(req.user.id)
      .select("+password");

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    // Verify current password
    const isMatch = await bcrypt.compare(
      currentPassword,
      user.password
    );

    if (!isMatch) {
      return res.status(400).json({
        message: "Current password is incorrect"
      });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(
      newPassword,
      12
    );

    user.password = hashedPassword;

    // Invalidate all previous login sessions
    user.tokenVersion = (user.tokenVersion || 0) + 1;

    await user.save();

    return res.status(200).json({
      message: "Password changed successfully. Please login again."
    });

  } catch (error) {
    console.error("Change password error:", error.message);

    return res.status(500).json({
      message: "Unable to change password"
    });
  }
};

// Logout from all devices
const logoutAllDevices = async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        $inc: {
          tokenVersion: 1
        }
      },
      {
        new: true
      }
    );

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    return res.status(200).json({
      message: "Logged out from all devices successfully. Please login again."
    });

  } catch (error) {
    console.error("Logout all devices error:", error.message);

    return res.status(500).json({
      message: "Unable to logout from all devices"
    });
  }
};

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
  logoutAllDevices
};
