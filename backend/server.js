
require("dotenv").config();

const express = require("express");
const http = require("http");
const cors = require("cors");
const helmet = require("helmet");

const connectDB = require("./config/db");
const { initializeWebSocket } = require("./websocket");
const { startSimulator } = require("./simulator/scoreSimulator");

// Routes
const authRoutes = require("./routes/authRoutes");
const matchRoutes = require("./routes/matchRoutes");
const userRoutes = require("./routes/userRoutes");
const passwordResetRoutes = require("./routes/passwordResetRoutes");
const predictionRoutes = require("./routes/predictionRoutes");
const chatRoutes = require("./routes/chatRoutes");
const aiRoutes = require("./routes/aiRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");
const pollRoutes = require("./routes/pollRoutes");
const playerRoutes = require("./routes/playerRoutes");
const adminRoutes = require("./routes/adminRoutes");

const app = express();

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is missing in .env");
  process.exit(1);
}

// Security
app.use(helmet());

app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:5173",
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json({ limit: "10kb" }));

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    message: "Krikbuzz API is running"
  });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/auth", passwordResetRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/users", userRoutes);
app.use("/api/predictions", predictionRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/polls", pollRoutes);
app.use("/api/players", playerRoutes);

// Admin API
app.use("/api/admin", adminRoutes);

console.log("Admin API routes registered");

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found",
    path: req.originalUrl
  });
});

// Global error handler
app.use((error, req, res, next) => {
  console.error("Server Error:", error.message);

  if (
    error instanceof SyntaxError &&
    error.status === 400 &&
    "body" in error
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON request"
    });
  }

  res.status(500).json({
    success: false,
    message: "Internal server error"
  });
});

// HTTP server
const server = http.createServer(app);

const PORT = process.env.PORT || 5051;

let serverStarted = false;

async function startServer() {
  if (serverStarted) {
    console.log("Server startup already requested.");
    return;
  }

  serverStarted = true;

  try {
    // Connect MongoDB
    await connectDB();
    console.log("MongoDB Connected Successfully");

    // Initialize WebSocket
    initializeWebSocket(server);
    console.log("WebSocket initialized");

    // Start HTTP server
    await new Promise((resolve, reject) => {
      server.once("error", reject);

      server.listen(PORT, () => {
        server.removeListener("error", reject);
        resolve();
      });
    });

    console.log("--------------------------------");
    console.log("KRIKBUZZ LIVE SERVER STARTED");
    console.log(`API: http://localhost:${PORT}`);
    console.log(`WebSocket: ws://localhost:${PORT}/ws`);
    console.log("Authentication API initialized");
    console.log("Predictions API initialized");
    console.log("Fan Chat API initialized");
    console.log("Krikbuzz AI API initialized");
    console.log("Notifications API initialized");
    console.log("Match Analytics API initialized");
    console.log("Live Polls API initialized");
    console.log("Player Performance API initialized");
    console.log("Admin API initialized");
    console.log("--------------------------------");

    // Start cricket simulator
    startSimulator();
    console.log("Cricket Score Simulator initialized");

  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
}

startServer();
