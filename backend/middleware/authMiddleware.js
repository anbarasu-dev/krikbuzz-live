
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Authentication middleware
const protect = async (req, res, next) => {
  try {
    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        message: "Authentication service unavailable"
      });
    }

    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Not authorized. Please login."
      });
    }

    const token = authHeader.substring(7).trim();

    if (!token) {
      return res.status(401).json({
        message: "Authentication token is missing"
      });
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    if (
      !decoded.id ||
      typeof decoded.tokenVersion !== "number"
    ) {
      return res.status(401).json({
        message: "Invalid authentication token"
      });
    }

    const user = await User.findById(decoded.id)
      .select("_id role tokenVersion");

    if (!user) {
      return res.status(401).json({
        message: "User not found. Please login again."
      });
    }

    if (decoded.tokenVersion !== user.tokenVersion) {
      return res.status(401).json({
        message: "Session expired. Please login again."
      });
    }

    req.user = {
      id: user._id.toString(),
      role: user.role === "user" ? "fan" : user.role,
      tokenVersion: user.tokenVersion
    };

    next();

  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        message: "Session expired. Please login again."
      });
    }

    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({
        message: "Invalid authentication token"
      });
    }

    console.error("Authentication error:", error.message);

    return res.status(500).json({
      message: "Authentication failed"
    });
  }
};

// Admin authorization middleware
const authorizeAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      message: "Authentication required"
    });
  }

  if (req.user.role !== "admin") {
    return res.status(403).json({
      message: "Access denied. Admin privileges required."
    });
  }

  next();
};

module.exports = protect;
module.exports.authorizeAdmin = authorizeAdmin;
