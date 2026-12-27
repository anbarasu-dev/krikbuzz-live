const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  getAllPlayers,
  getPlayerById
} = require("../controllers/playerController");

// Get all players
router.get("/", protect, getAllPlayers);

// Get one player by ID
router.get("/:id", protect, getPlayerById);

module.exports = router;