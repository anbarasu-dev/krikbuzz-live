
const express = require("express");
const router = express.Router();

const {
  createPoll,
  getPolls,
  votePoll,
  closePoll
} = require("../controllers/pollController");

const protect = require("../middleware/authMiddleware");

router.post("/", protect, createPoll);
router.get("/:matchId", protect, getPolls);
router.post("/:pollId/vote", protect, votePoll);
router.patch("/:pollId/close", protect, closePoll);

module.exports = router;
