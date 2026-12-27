
const express = require("express");
const router = express.Router();

const Match = require("../models/Match");

const {
  getLiveMatches,
  getMatchScorecard
} = require("../services/cricketApi");

const MODEL_NAME = "gemini-3.5-flash-lite";

let aiClient = null;
let cooldownUntil = 0;

// =====================================
// QUESTION DETECTION
// =====================================

function needsLiveData(question) {
  const keywords = [
    "live",
    "current score",
    "latest score",
    "today's match",
    "todays match",
    "ongoing match",
    "playing now",
    "winning chances",
    "win probability",
    "match analysis",
    "match situation",
    "scorecard",
    "batting now",
    "bowling now",
    "who is winning",
    "predict winner",
    "match prediction",
    "who will win",
    "winning probability",
    "predict the winner"
  ];

  const text = question.toLowerCase();

  return keywords.some(keyword => text.includes(keyword));
}

// =====================================
// SIMPLE SCORE QUESTION
// =====================================

function isScoreQuestion(question) {
  const text = question.toLowerCase();

  const keywords = [
    "current score",
    "latest score",
    "what is the score",
    "what's the score",
    "how many runs",
    "how many wickets",
    "current run rate",
    "current overs",
    "how many overs",
    "score now",
    "demo match score"
  ];

  return keywords.some(keyword => text.includes(keyword));
}

// =====================================
// PREDICTION QUESTION
// =====================================

function isPredictionQuestion(question) {
  const keywords = [
    "predict",
    "prediction",
    "who will win",
    "winner",
    "winning probability",
    "winning chances",
    "win probability"
  ];

  const text = question.toLowerCase();

  return keywords.some(keyword => text.includes(keyword));
}

// =====================================
// GEMINI ERROR DETECTION
// =====================================

function isQuotaError(error) {
  const message = String(error?.message || "").toLowerCase();

  return (
    error?.status === 429 ||
    error?.statusCode === 429 ||
    error?.code === 429 ||
    message.includes("resource_exhausted") ||
    message.includes("quota exceeded") ||
    message.includes("too many requests")
  );
}

function isNetworkError(error) {
  const message = String(error?.message || "").toLowerCase();

  return (
    message.includes("fetch failed") ||
    message.includes("network error") ||
    message.includes("econnreset") ||
    message.includes("enotfound") ||
    message.includes("etimedout") ||
    message.includes("eai_again")
  );
}

function getRetryDelay(error) {
  const message = String(error?.message || "");

  const match = message.match(
    /retry in\s+((?:[\d.]+h)?(?:[\d.]+m)?(?:[\d.]+s)?)/i
  );

  if (!match || !match[1]) {
    return 60 * 1000;
  }

  const duration = match[1];

  const hours =
    Number((duration.match(/([\d.]+)h/i) || [])[1]) || 0;

  const minutes =
    Number((duration.match(/([\d.]+)m/i) || [])[1]) || 0;

  const seconds =
    Number((duration.match(/([\d.]+)s/i) || [])[1]) || 0;

  const milliseconds =
    ((hours * 3600) + (minutes * 60) + seconds) * 1000;

  return milliseconds > 0
    ? Math.ceil(milliseconds)
    : 60 * 1000;
}

function updateCooldown(error) {
  let delay;

  if (isQuotaError(error)) {
    delay = getRetryDelay(error);
  } else if (isNetworkError(error)) {
    delay = 30 * 1000;
  } else {
    delay = 15 * 1000;
  }

  cooldownUntil = Math.max(
    cooldownUntil,
    Date.now() + delay
  );

  console.log(
    `Krikbuzz AI paused for ${Math.ceil(delay / 1000)} seconds.`
  );
}

// =====================================
// GEMINI CLIENT
// =====================================

function getAIClient() {
  if (!process.env.GEMINI_API_KEY) {
    return null;
  }

  if (!aiClient) {
    const { GoogleGenAI } = require("@google/genai");

    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY
    });
  }

  return aiClient;
}

// =====================================
// FORMAT OVERS
// =====================================

function getOvers(match) {
  if (typeof match.legalBalls === "number") {
    const completedOvers = Math.floor(match.legalBalls / 6);
    const remainingBalls = match.legalBalls % 6;

    return `${completedOvers}.${remainingBalls}`;
  }

  if (typeof match.overs === "number") {
    return match.overs.toFixed(1);
  }

  if (typeof match.overs === "string") {
    return match.overs;
  }

  return null;
}

// =====================================
// BUILD DATABASE ANSWER
// =====================================

function buildStoredMatchAnswer(match) {
  if (!match) {
    return null;
  }

  const teams = Array.isArray(match.teams)
    ? match.teams
    : [];

  const teamNames = teams.map(team => {
    if (typeof team === "string") {
      return team;
    }

    return team.name || team.teamName || "";
  }).filter(Boolean);

  const battingTeam =
    match.battingTeam ||
    match.currentBattingTeam ||
    match.batting ||
    null;

  const score =
    typeof match.score === "number"
      ? match.score
      : null;

  const wickets =
    typeof match.wickets === "number"
      ? match.wickets
      : null;

  const overs = getOvers(match);

  const runRate =
    typeof match.currentRunRate === "number"
      ? match.currentRunRate
      : null;

  const innings =
    match.currentInnings || match.innings || null;

  const lines = [];

  lines.push("Krikbuzz Live Match Information");

  if (teamNames.length > 0) {
    lines.push(`Teams: ${teamNames.join(" vs ")}`);
  } else if (match.matchName) {
    lines.push(`Match: ${match.matchName}`);
  }

  if (battingTeam) {
    lines.push(`Batting team: ${battingTeam}`);
  }

  if (score !== null && wickets !== null) {
    lines.push(`Current score: ${score}/${wickets}`);
  } else if (score !== null) {
    lines.push(`Current score: ${score} runs`);
  }

  if (overs !== null) {
    lines.push(`Overs: ${overs}`);
  }

  if (runRate !== null) {
    lines.push(`Current run rate: ${runRate}`);
  }

  if (innings !== null) {
    lines.push(`Current innings: ${innings}`);
  }

  if (match.status) {
    lines.push(`Match status: ${match.status}`);
  }

  if (lines.length === 1) {
    return null;
  }

  lines.push("");
  lines.push("Source: Stored Krikbuzz match data.");

  return lines.join("\n");
}

// =====================================
// POST: ASK KRIKBUZZ AI
// =====================================

router.post("/ask", async (req, res) => {
  try {
    const { question, matchId } = req.body;

    if (
      !question ||
      typeof question !== "string" ||
      !question.trim()
    ) {
      return res.status(400).json({
        message: "Please enter a valid question."
      });
    }

    const cleanQuestion = question.trim();

    if (cleanQuestion.length > 2000) {
      return res.status(400).json({
        message: "Question must be under 2000 characters."
      });
    }

    const predictionRequested =
      isPredictionQuestion(cleanQuestion);

    const scoreRequested =
      isScoreQuestion(cleanQuestion);

    const liveDataRequested =
      needsLiveData(cleanQuestion) || Boolean(matchId);

    let cricketContext =
      "No live cricket data was requested.";

    let contextSource = "General Cricket Knowledge";

    let storedMatch = null;
    let fallbackAnswer = null;

    // =====================================
    // GET STORED MATCH DATA
    // =====================================

    if (liveDataRequested) {
      try {
        const selectedMatchId = matchId || "demo";

        storedMatch = await Match.findOne({
          matchId: selectedMatchId
        }).lean();

        if (storedMatch) {
          fallbackAnswer =
            buildStoredMatchAnswer(storedMatch);

          cricketContext = JSON.stringify(
            storedMatch
          ).slice(0, 15000);

          contextSource = "MongoDB Stored Match Data";
        }

      } catch (error) {
        console.error(
          "MongoDB Match Fetch Error:",
          error.message
        );
      }
    }

    // =====================================
    // ANSWER SIMPLE SCORE QUESTIONS
    // WITHOUT GEMINI
    // =====================================

    if (
      scoreRequested &&
      !predictionRequested &&
      fallbackAnswer
    ) {
      return res.status(200).json({
        message: "Answer generated from MongoDB.",
        answer: fallbackAnswer,
        source: "MongoDB",
        mode: "Database Fallback",
        aiAvailable: false
      });
    }

    // =====================================
    // GET EXTERNAL CRICKET DATA
    // =====================================

    if (liveDataRequested && !storedMatch) {
      try {
        if (matchId) {
          const scorecard =
            await getMatchScorecard(matchId);

          cricketContext = JSON.stringify(
            scorecard
          ).slice(0, 15000);

          contextSource = "Real Cricket Match Scorecard";

        } else {
          const liveMatches = await getLiveMatches();

          cricketContext = JSON.stringify(
            liveMatches
          ).slice(0, 15000);

          contextSource = "Real Cricket Live Match API";
        }

      } catch (error) {
        console.error(
          "AI Cricket Data Fetch Error:",
          error.message
        );

        cricketContext =
          "Live cricket data is currently unavailable.";

        contextSource = "Live Data Unavailable";
      }
    }

    // =====================================
    // CHECK GEMINI API KEY
    // =====================================

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        message: "Gemini API key is missing. Stored score answers may still be available.",
        source: contextSource,
        aiAvailable: false
      });
    }

    // =====================================
    // CHECK COOLDOWN
    // =====================================

    if (Date.now() < cooldownUntil) {
      const remainingSeconds = Math.ceil(
        (cooldownUntil - Date.now()) / 1000
      );

      return res.status(503).json({
        message: "Krikbuzz AI is temporarily unavailable. Please try again later.",
        retryAfter: remainingSeconds,
        source: contextSource,
        aiAvailable: false
      });
    }

    // =====================================
    // PREDICTION INSTRUCTIONS
    // =====================================

    const predictionInstructions = predictionRequested
      ? `
MATCH PREDICTION MODE:

1. Predicted winner, or state that prediction is not possible.
2. Current match situation.
3. Batting team performance.
4. Bowling team performance.
5. Important factors affecting the result.
6. Winning probability only when sufficient data supports it.
7. Short explanation.

RULES:
- Predictions are estimates, never guarantees.
- Do not invent statistics or probabilities.
- If data is insufficient, clearly say so.
- Never use unrelated general knowledge to predict a live match.
`
      : "";

    // =====================================
    // GEMINI PROMPT
    // =====================================

    const prompt = `
You are Krikbuzz AI, an intelligent cricket assistant.

RESPONSIBILITIES:
- Answer cricket questions in simple English.
- Analyze live cricket scores when data is provided.
- Explain batting and bowling performance.
- Explain wickets, run rate and match situations.
- Explain cricket rules and strategies.
- Never invent scores, players, statistics or match results.

LIVE DATA RULES:
- Use supplied cricket data as the source of truth.
- Do not treat upcoming or completed matches as live.
- If live data is unavailable, clearly explain that.
- Never pretend to have real-time information.

${predictionInstructions}

DATA SOURCE:
${contextSource}

CRICKET DATA:
${cricketContext}

USER QUESTION:
${cleanQuestion}

Give a clear and useful answer.
`;

    // =====================================
    // CALL GEMINI
    // =====================================

    try {
      const ai = getAIClient();

      if (!ai) {
        throw new Error("Gemini client is unavailable.");
      }

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt
      });

      if (!response.text) {
        throw new Error("Gemini returned an empty response.");
      }

      return res.status(200).json({
        message: "AI response generated successfully.",
        answer: response.text,
        source: contextSource,
        mode: predictionRequested
          ? "Match Prediction"
          : "Cricket Assistant",
        aiAvailable: true
      });

    } catch (error) {
      console.error(
        "Krikbuzz AI Error:",
        error.message || error
      );

      updateCooldown(error);

      if (
        isQuotaError(error) &&
        scoreRequested &&
        !predictionRequested &&
        fallbackAnswer
      ) {
        return res.status(200).json({
          message: "Gemini quota exhausted. Answer generated from MongoDB.",
          answer: fallbackAnswer,
          source: "MongoDB",
          mode: "Database Fallback",
          aiAvailable: false
        });
      }

      if (isQuotaError(error)) {
        return res.status(503).json({
          message: "Krikbuzz AI has reached its Gemini API quota. Please try again after the quota resets.",
          aiAvailable: false
        });
      }

      if (isNetworkError(error)) {
        return res.status(503).json({
          message: "Unable to connect to Gemini. Please check the internet connection and try again later.",
          aiAvailable: false
        });
      }

      return res.status(500).json({
        message: "Krikbuzz AI encountered an error.",
        aiAvailable: false
      });
    }

  } catch (error) {
    console.error(
      "Krikbuzz AI Route Error:",
      error
    );

    return res.status(500).json({
      message: "AI service failed. Please try again."
    });
  }
});

module.exports = router;
