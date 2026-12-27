
const mongoose = require("mongoose");

const passwordResetSchema = new mongoose.Schema(
  {
    // Registered email
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true
    },

    // Hashed OTP
    otp: {
      type: String,
      required: true,
      select: false
    },

    // Maximum OTP attempts
    attempts: {
      type: Number,
      default: 0,
      min: 0,
      max: 5
    },

    // OTP expiry: MongoDB automatically deletes expired records
    expiresAt: {
      type: Date,
      required: true,
      expires: 0
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model(
  "PasswordReset",
  passwordResetSchema
);
