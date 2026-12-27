const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  getChatMessages,
  sendChatMessage
} = require("../controllers/chatController");

router.get("/messages", protect, getChatMessages);
router.post("/messages", protect, sendChatMessage);

module.exports = router;