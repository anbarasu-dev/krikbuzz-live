
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const User = require("../models/User");
const PasswordReset = require("../models/PasswordReset");
const { sendOTPEmail } = require("../services/emailService");

// Hash OTP or reset token
const hashToken = (token) => {
  return crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");
};

// Secure hash comparison
const compareHash = (first, second) => {
  if (
    typeof first !== "string" ||
    typeof second !== "string" ||
    first.length !== 64 ||
    second.length !== 64
  ) {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(first, "hex"),
    Buffer.from(second, "hex")
  );
};

// Generate and send OTP
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email || typeof email !== "string") {
      return res.status(400).json({
        message: "Valid email is required"
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(normalizedEmail)) {
      return res.status(400).json({
        message: "Please enter a valid email address"
      });
    }

    const user = await User.findOne({
      email: normalizedEmail
    });

    // Do not reveal whether an account exists
    if (!user) {
      return res.status(200).json({
        message: "If the account exists, an OTP will be sent."
      });
    }

    const otp = crypto
      .randomInt(100000, 1000000)
      .toString();

    const hashedOTP = hashToken(otp);

    await PasswordReset.deleteMany({
      email: normalizedEmail
    });

    await PasswordReset.create({
      email: normalizedEmail,
      otp: hashedOTP,
      attempts: 0,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000)
    });

    try {
      await sendOTPEmail(normalizedEmail, otp);
    } catch (emailError) {
      await PasswordReset.deleteMany({
        email: normalizedEmail
      });

      throw emailError;
    }

    return res.status(200).json({
      message: "OTP sent successfully. Check your email."
    });

  } catch (error) {
    console.error("Forgot password error:", error.message);

    return res.status(500).json({
      message: "Unable to send OTP"
    });
  }
};

// Verify OTP
const verifyOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (
      !email ||
      typeof email !== "string" ||
      typeof otp !== "string" ||
      !/^\d{6}$/.test(otp)
    ) {
      return res.status(400).json({
        message: "Valid email and 6-digit OTP are required"
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const resetRecord = await PasswordReset.findOne({
      email: normalizedEmail
    });

    if (
      !resetRecord ||
      resetRecord.expiresAt <= new Date()
    ) {
      return res.status(400).json({
        message: "OTP is invalid or expired"
      });
    }

    if (resetRecord.attempts >= 5) {
      await PasswordReset.deleteMany({
        email: normalizedEmail
      });

      return res.status(429).json({
        message: "Maximum OTP attempts reached. Request a new OTP."
      });
    }

    const hashedOTP = hashToken(otp);

    if (!compareHash(hashedOTP, resetRecord.otp)) {
      resetRecord.attempts += 1;

      if (resetRecord.attempts >= 5) {
        await PasswordReset.deleteMany({
          email: normalizedEmail
        });

        return res.status(429).json({
          message: "Maximum OTP attempts reached. Request a new OTP."
        });
      }

      await resetRecord.save();

      return res.status(400).json({
        message: `Incorrect OTP. ${5 - resetRecord.attempts} attempts remaining.`
      });
    }

    const user = await User.findOne({
      email: normalizedEmail
    });

    if (!user) {
      return res.status(400).json({
        message: "Invalid password reset request"
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        message: "Authentication service unavailable"
      });
    }

    // Create temporary reset token
    const resetToken = jwt.sign(
      {
        id: user._id,
        purpose: "password-reset"
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "10m"
      }
    );

    user.passwordResetTokenHash = hashToken(resetToken);

    await user.save();

    await PasswordReset.deleteMany({
      email: normalizedEmail
    });

    return res.status(200).json({
      message: "OTP verified successfully",
      resetToken
    });

  } catch (error) {
    console.error("OTP verification error:", error.message);

    return res.status(500).json({
      message: "Unable to verify OTP"
    });
  }
};

// Reset password
const resetPassword = async (req, res) => {
  try {
    const {
      resetToken,
      newPassword,
      confirmPassword
    } = req.body;

    if (
      typeof resetToken !== "string" ||
      typeof newPassword !== "string" ||
      typeof confirmPassword !== "string"
    ) {
      return res.status(400).json({
        message: "All fields are required"
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters"
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        message: "Passwords do not match"
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        message: "Authentication service unavailable"
      });
    }

    // Verify temporary reset token
    const decoded = jwt.verify(
      resetToken,
      process.env.JWT_SECRET
    );

    if (
      decoded.purpose !== "password-reset" ||
      !decoded.id
    ) {
      return res.status(401).json({
        message: "Invalid reset token"
      });
    }

    const hashedResetToken = hashToken(resetToken);

    const hashedPassword = await bcrypt.hash(
      newPassword,
      12
    );

    // Update password and invalidate previous sessions
    const user = await User.findOneAndUpdate(
      {
        _id: decoded.id,
        passwordResetTokenHash: hashedResetToken
      },
      {
        $set: {
          password: hashedPassword,
          passwordResetTokenHash: null
        },
        $inc: {
          tokenVersion: 1
        }
      },
      {
        new: true,
        runValidators: true
      }
    );

    if (!user) {
      return res.status(401).json({
        message: "Reset token is invalid, expired, or already used"
      });
    }

    return res.status(200).json({
      message: "Password reset successfully. All previous sessions have been logged out. Please login again."
    });

  } catch (error) {
    console.error("Password reset error:", error.message);

    return res.status(400).json({
      message: "Reset token is invalid or expired"
    });
  }
};

module.exports = {
  forgotPassword,
  verifyOTP,
  resetPassword
};
