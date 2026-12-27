
const axios = require("axios");
const CricketCache = require("../models/CricketCache");

// =====================================
// PLAYER PHOTO CACHE
// =====================================

const photoCache = new Map();

const PHOTO_CACHE_DURATION = 24 * 60 * 60 * 1000;
const PHOTO_REQUEST_TIMEOUT = 8000;

// =====================================
// CREATE CRICBUZZ PLAYER SLUG
// =====================================

const createPlayerSlug = (name) => {
  return String(name || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
};

// =====================================
// GET PLAYER PHOTO FROM CRICBUZZ
// =====================================

const getCricbuzzPlayerPhoto = async (player) => {
  try {
    const playerId = player.cricbuzz_id;

    if (!playerId || !player.name) {
      return null;
    }

    const cacheKey = String(playerId);
    const cached = photoCache.get(cacheKey);

    if (cached && Date.now() < cached.expiresAt) {
      return cached.photoUrl;
    }

    const slug = createPlayerSlug(player.name);

    const profileUrl =
      `https://www.cricbuzz.com/profiles/${playerId}/${slug}`;

    const response = await axios.get(profileUrl, {
      timeout: PHOTO_REQUEST_TIMEOUT,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36",
        Accept: "text/html"
      }
    });

    const html = response.data;

    const matches =
      html.match(
        /https:\/\/static\.cricbuzz\.com\/a\/img\/v1\/i1\/[^"'\\\s<>]+?\.(?:jpg|jpeg|png|webp)(?:\?[^"'\\\s<>]*)?/gi
      ) || [];

    const nameParts = slug
      .split("-")
      .filter((part) => part.length >= 4);

    let photoUrl = null;

    for (const match of matches) {
      const cleanUrl = match
        .replace(/&amp;/g, "&")
        .replace(/\\u0026/g, "&")
        .replace(/\\+$/g, "");

      const filename = cleanUrl
        .split("?")[0]
        .split("/")
        .pop()
        .replace(/\.(jpg|jpeg|png|webp)$/i, "")
        .toLowerCase();

      // Ignore generic Cricbuzz logos.
      if (!filename || filename === "i") {
        continue;
      }

      // Accept only an image whose filename matches
      // at least one distinctive part of the player's name.
      const nameMatches = nameParts.some((part) =>
        filename.includes(part)
      );

      if (nameMatches) {
        photoUrl = cleanUrl;
        break;
      }
    }

    photoCache.set(cacheKey, {
      photoUrl,
      expiresAt: Date.now() + PHOTO_CACHE_DURATION
    });

    return photoUrl;

  } catch (error) {
    console.error(
      `Cricbuzz Photo Error (${player.name}):`,
      error.response?.status || error.message
    );

    return null;
  }
};

// =====================================
// GET EXISTING PLAYER PHOTO
// =====================================

const getPlayerPhoto = (player, item) => {
  const sources = [player, item];

  const fields = [
    "photoUrl",
    "imageUrl",
    "playerImg",
    "image",
    "photo",
    "img",
    "profileImage",
    "profileImageUrl"
  ];

  for (const source of sources) {
    if (!source) continue;

    for (const field of fields) {
      const value = source[field];

      if (typeof value === "string" && value.trim()) {
        return value.trim();
      }

      if (
        value &&
        typeof value === "object" &&
        typeof value.url === "string"
      ) {
        return value.url;
      }
    }
  }

  return null;
};

// =====================================
// SHARED PLAYER DATA
// =====================================

const getAllPlayersData = async () => {
  const cachedMatches = await CricketCache.find({
    cacheKey: /^scorecard_/
  }).lean();

  const players = {};

  const createPlayer = (player, item) => {
    const id = player.id;

    if (!players[id]) {
      players[id] = {
        id,
        name: player.name || "Unknown Player",
        cricbuzz_id: player.cricbuzz_id || null,
        photoUrl: getPlayerPhoto(player, item),
        matches: 0,
        innings: 0,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        wickets: 0,
        bowlingRuns: 0,
        bowlingOvers: 0,
        battingAverage: 0,
        strikeRate: 0,
        economy: 0
      };
    } else {
      if (!players[id].photoUrl) {
        players[id].photoUrl = getPlayerPhoto(player, item);
      }

      if (!players[id].cricbuzz_id && player.cricbuzz_id) {
        players[id].cricbuzz_id = player.cricbuzz_id;
      }

      if (
        players[id].name === "Unknown Player" &&
        player.name
      ) {
        players[id].name = player.name;
      }
    }

    return players[id];
  };

  cachedMatches.forEach((cache) => {
    const match = cache.data;

    if (!match || !Array.isArray(match.scorecard)) {
      return;
    }

    match.scorecard.forEach((inning) => {

      // BATTING STATISTICS
      (inning.batting || []).forEach((item) => {
        const player = item.batsman;

        if (!player || !player.id) return;

        const currentPlayer = createPlayer(player, item);

        currentPlayer.innings += 1;
        currentPlayer.runs += Number(item.r || 0);
        currentPlayer.balls += Number(item.b || 0);
        currentPlayer.fours += Number(item["4s"] || 0);
        currentPlayer.sixes += Number(item["6s"] || 0);
      });

      // BOWLING STATISTICS
      (inning.bowling || []).forEach((item) => {
        const player = item.bowler;

        if (!player || !player.id) return;

        const currentPlayer = createPlayer(player, item);

        currentPlayer.wickets += Number(item.w || 0);
        currentPlayer.bowlingRuns += Number(item.r || 0);
        currentPlayer.bowlingOvers += Number(item.o || 0);
      });
    });
  });

  const result = Object.values(players).map((player) => ({
    ...player,

    battingAverage:
      player.innings > 0
        ? Number((player.runs / player.innings).toFixed(2))
        : 0,

    strikeRate:
      player.balls > 0
        ? Number(
            ((player.runs / player.balls) * 100).toFixed(2)
          )
        : 0,

    economy:
      player.bowlingOvers > 0
        ? Number(
            (player.bowlingRuns / player.bowlingOvers).toFixed(2)
          )
        : 0
  }));

  // =====================================
  // FETCH MISSING PHOTOS (4 AT A TIME)
  // =====================================

  let nextIndex = 0;

  const workers = Array.from(
    { length: 4 },
    async () => {
      while (nextIndex < result.length) {
        const currentIndex = nextIndex++;

        const player = result[currentIndex];

        if (player.photoUrl || !player.cricbuzz_id) {
          continue;
        }

        player.photoUrl =
          await getCricbuzzPlayerPhoto(player);
      }
    }
  );

  await Promise.all(workers);

  return result;
};

// =====================================
// GET ALL PLAYER STATISTICS
// =====================================

const getAllPlayers = async (req, res) => {
  try {
    const result = await getAllPlayersData();

    res.status(200).json({
      success: true,
      totalPlayers: result.length,
      players: result
    });

  } catch (error) {
    console.error("Player Statistics Error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to fetch player statistics"
    });
  }
};

// =====================================
// GET SINGLE PLAYER
// =====================================

const getPlayerById = async (req, res) => {
  try {
    const players = await getAllPlayersData();

    const player = players.find(
      (item) => item.id === req.params.id
    );

    if (!player) {
      return res.status(404).json({
        success: false,
        message: "Player not found"
      });
    }

    res.status(200).json({
      success: true,
      player
    });

  } catch (error) {
    console.error("Single Player Error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to fetch player"
    });
  }
};

module.exports = {
  getAllPlayers,
  getPlayerById
};
