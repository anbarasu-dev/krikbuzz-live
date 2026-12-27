
const { GoogleGenAI } = require("@google/genai");

const MODEL_NAME = "gemini-3.5-flash-lite";

const MAX_REQUESTS_PER_MINUTE = 10;
const ONE_MINUTE = 60 * 1000;

// Network errors get a short cooldown.
const NETWORK_COOLDOWN = 30 * 1000;

// General temporary errors get a cooldown.
const ERROR_COOLDOWN = 15 * 1000;

let aiClient = null;
let requestTimestamps = [];
let cooldownUntil = 0;

function getAIClient() {
  if (!process.env.GEMINI_API_KEY) {
    return null;
  }

  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY
    });
  }

  return aiClient;
}

// =====================================
// PARSE GEMINI RETRY TIME
// Supports:
// 60s
// 2m30s
// 2h3m31.5s
// =====================================

function getRetryDelay(message) {
  const match = String(message).match(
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

  const totalMilliseconds =
    ((hours * 3600) + (minutes * 60) + seconds) * 1000;

  return totalMilliseconds > 0
    ? Math.ceil(totalMilliseconds)
    : 60 * 1000;
}

// =====================================
// CHECK QUOTA ERROR
// =====================================

function handleQuotaError(error) {
  const message = String(error?.message || "");

  const isQuotaError =
    error?.status === 429 ||
    error?.statusCode === 429 ||
    error?.code === 429 ||
    message.includes("429") ||
    message.includes("RESOURCE_EXHAUSTED") ||
    message.toLowerCase().includes("quota exceeded");

  if (!isQuotaError) {
    return false;
  }

  const retryMilliseconds = getRetryDelay(message);

  cooldownUntil = Math.max(
    cooldownUntil,
    Date.now() + retryMilliseconds
  );

  console.log(
    `AI Commentary: Gemini quota reached. Pausing requests for ${Math.ceil(retryMilliseconds / 1000)} seconds.`
  );

  return true;
}

// =====================================
// CHECK NETWORK ERROR
// =====================================

function handleNetworkError(error) {
  const message = String(error?.message || "").toLowerCase();

  const isNetworkError =
    message.includes("fetch failed") ||
    message.includes("network error") ||
    message.includes("econnreset") ||
    message.includes("enotfound") ||
    message.includes("etimedout") ||
    message.includes("eai_again");

  if (!isNetworkError) {
    return false;
  }

  cooldownUntil = Math.max(
    cooldownUntil,
    Date.now() + NETWORK_COOLDOWN
  );

  console.error(
    "AI Commentary: Network connection failed. Pausing requests for 30 seconds."
  );

  return true;
}

// =====================================
// REQUEST RATE LIMIT
// =====================================

function canMakeRequest() {
  const now = Date.now();

  if (now < cooldownUntil) {
    return false;
  }

  requestTimestamps = requestTimestamps.filter(
    timestamp => now - timestamp < ONE_MINUTE
  );

  if (requestTimestamps.length >= MAX_REQUESTS_PER_MINUTE) {
    return false;
  }

  requestTimestamps.push(now);

  return true;
}

// =====================================
// GENERATE BALL COMMENTARY
// =====================================

async function generateBallCommentary(ball) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return null;
    }

    if (!canMakeRequest()) {
      return null;
    }

    const ai = getAIClient();

    if (!ai) {
      return null;
    }

    const prompt = `
You are Krikbuzz AI cricket commentator.

Generate exactly ONE short, exciting commentary line.

Use ONLY the supplied ball data.
Never invent player actions, match events, or statistics.

Ball data:
${JSON.stringify({
  overBall: ball.overBall,
  batsman: ball.batsman,
  bowler: ball.bowler,
  runs: ball.runs,
  batsmanRuns: ball.batsmanRuns,
  wicket: ball.wicket,
  wicketType: ball.wicketType,
  extras: ball.extras,
  score: ball.score,
  wickets: ball.wickets,
  overs: ball.overs,
  innings: ball.innings
})}

Rules:
- Maximum 25 words.
- Simple English.
- Exciting cricket commentary.
- Do not add unsupported details.
- Return commentary only.
`;

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt
    });

    const commentary = response.text?.trim();

    return commentary || null;

  } catch (error) {
    if (handleQuotaError(error)) {
      return null;
    }

    if (handleNetworkError(error)) {
      return null;
    }

    cooldownUntil = Math.max(
      cooldownUntil,
      Date.now() + ERROR_COOLDOWN
    );

    console.error(
      "AI Commentary Error:",
      error.message || error
    );

    // AI errors must never stop the cricket simulator.
    return null;
  }
}

module.exports = {
  generateBallCommentary
};
