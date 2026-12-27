
const Poll = require("../models/Poll");

const createPoll = async (req, res) => {
  try {
    const { matchId, question, options, expiresAt } = req.body;

    if (
      !matchId ||
      typeof question !== "string" ||
      !Array.isArray(options)
    ) {
      return res.status(400).json({
        success: false,
        message: "Match ID, question and options are required"
      });
    }

    const cleanOptions = options
      .filter(option => typeof option === "string")
      .map(option => option.trim())
      .filter(option => option.length > 0);

    if (
      question.trim().length === 0 ||
      question.trim().length > 200 ||
      cleanOptions.length < 2 ||
      cleanOptions.length > 6
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid question and 2 to 6 options"
      });
    }

    const validExpiry = expiresAt
      ? new Date(expiresAt)
      : null;

    if (
      validExpiry &&
      (
        Number.isNaN(validExpiry.getTime()) ||
        validExpiry <= new Date()
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Expiry must be a future date"
      });
    }

    const poll = await Poll.create({
      matchId: matchId.trim(),
      question: question.trim(),
      options: cleanOptions.map(text => ({ text })),
      createdBy: req.user.id,
      expiresAt: validExpiry
    });

    res.status(201).json({
      success: true,
      message: "Poll created successfully",
      poll
    });

  } catch (error) {
    console.error("Create Poll Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to create poll"
    });
  }
};

const getPolls = async (req, res) => {
  try {
    const { matchId } = req.params;

    const polls = await Poll.find({ matchId })
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      polls
    });

  } catch (error) {
    console.error("Get Polls Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch polls"
    });
  }
};

const votePoll = async (req, res) => {
  try {
    const { pollId } = req.params;
    const { optionIndex } = req.body;

    if (
      !Number.isInteger(optionIndex) ||
      optionIndex < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid option"
      });
    }

    const poll = await Poll.findOneAndUpdate(
      {
        _id: pollId,
        isActive: true,
        $or: [
          { expiresAt: null },
          { expiresAt: { $gt: new Date() } }
        ],
        voters: { $ne: req.user.id },
        [`options.${optionIndex}`]: { $exists: true }
      },
      {
        $inc: {
          [`options.${optionIndex}.votes`]: 1
        },
        $addToSet: {
          voters: req.user.id
        }
      },
      {
        new: true,
        runValidators: true
      }
    );

    if (!poll) {
      return res.status(400).json({
        success: false,
        message: "Poll unavailable, expired, or you have already voted"
      });
    }

    res.status(200).json({
      success: true,
      message: "Vote submitted successfully",
      poll
    });

  } catch (error) {
    console.error("Vote Poll Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to submit vote"
    });
  }
};

const closePoll = async (req, res) => {
  try {
    const poll = await Poll.findOneAndUpdate(
      {
        _id: req.params.pollId,
        createdBy: req.user.id,
        isActive: true
      },
      {
        isActive: false
      },
      {
        new: true
      }
    );

    if (!poll) {
      return res.status(404).json({
        success: false,
        message: "Poll not found or you cannot close it"
      });
    }

    res.status(200).json({
      success: true,
      message: "Poll closed successfully",
      poll
    });

  } catch (error) {
    console.error("Close Poll Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to close poll"
    });
  }
};

module.exports = {
  createPoll,
  getPolls,
  votePoll,
  closePoll
};
