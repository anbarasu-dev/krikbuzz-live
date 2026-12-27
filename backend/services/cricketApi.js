
const axios = require("axios");
const CricketCache = require("../models/CricketCache");

const API_URL = process.env.CRICKET_API_URL;

const ALL_MATCHES_API_URL =
  process.env.CRICKET_ALL_MATCHES_URL ||
  "https://api.cricapi.com/v1/matches";

const API_KEY = process.env.CRICKET_API_KEY;

// =====================================
// CACHE SETTINGS
// =====================================

const MATCH_CACHE_DURATION = 5 * 60 * 1000;
const ALL_MATCHES_CACHE_DURATION = 30 * 60 * 1000;
const SCORECARD_CACHE_DURATION = 10 * 60 * 1000;

const BLOCK_COOLDOWN = 15 * 60 * 1000;
const DAILY_LIMIT_COOLDOWN = 24 * 60 * 60 * 1000;

// =====================================
// MEMORY CACHE
// =====================================

let matchCache = null;
let matchCacheTime = 0;

let allMatchesCache = null;
let allMatchesCacheTime = 0;

let blockedUntil = 0;

// Prevent repeated quota log messages.
let lastBlockLogTime = 0;
const BLOCK_LOG_INTERVAL = 60 * 1000;

let activeMatchRequest = null;
let activeAllMatchesRequest = null;

const scorecardMemoryCache = new Map();
const scorecardRequests = new Map();

// =====================================
// MONGODB CACHE READ
// =====================================

const getSavedCache = async (cacheKey) => {
  return CricketCache.findOne({ cacheKey });
};

// =====================================
// MONGODB CACHE SAVE
// =====================================

const saveCache = async (cacheKey, data) => {
  try {
    await CricketCache.findOneAndUpdate(
      { cacheKey },
      {
        $set: {
          data,
          updatedAt: new Date()
        }
      },
      {
        upsert: true,
        returnDocument: "after"
      }
    );

    console.log(`MongoDB cache saved: ${cacheKey}`);
  } catch (error) {
    console.error("Cache save error:", error.message);
  }
};

// =====================================
// CHECK API QUOTA BLOCK
// =====================================

const getBlockState = async () => {
  try {
    const saved = await CricketCache.findOne({
      cacheKey: "cricket_api_block"
    });

    const savedBlockedUntil = saved?.data?.blockedUntil
      ? new Date(saved.data.blockedUntil).getTime()
      : 0;

    if (
      Number.isFinite(savedBlockedUntil) &&
      savedBlockedUntil > blockedUntil
    ) {
      blockedUntil = savedBlockedUntil;
    }

    if (Date.now() >= blockedUntil) {
      if (blockedUntil > 0) {
        console.log("Cricket API quota protection expired.");
      }

      blockedUntil = 0;
      lastBlockLogTime = 0;

      if (saved?.data?.blockedUntil) {
        await CricketCache.findOneAndUpdate(
          { cacheKey: "cricket_api_block" },
          {
            $set: {
              data: {
                blockedUntil: null
              },
              updatedAt: new Date()
            }
          }
        );
      }

      return false;
    }

    const remainingMinutes = Math.ceil(
      (blockedUntil - Date.now()) / 60000
    );

    // Print block status only once per minute.
    if (
      Date.now() - lastBlockLogTime >= BLOCK_LOG_INTERVAL
    ) {
      console.log(
        `Cricket API blocked. Retry in approximately ${remainingMinutes} minutes.`
      );

      lastBlockLogTime = Date.now();
    }

    return true;
  } catch (error) {
    console.error(
      "Quota protection check failed:",
      error.message
    );

    throw new Error(
      "Cannot verify Cricket API quota protection. External API request stopped."
    );
  }
};

// =====================================
// SAVE API QUOTA BLOCK
// =====================================

const saveBlockState = async (duration, reason) => {
  blockedUntil = Date.now() + duration;

  try {
    await CricketCache.findOneAndUpdate(
      { cacheKey: "cricket_api_block" },
      {
        $set: {
          data: {
            blockedUntil: new Date(blockedUntil),
            reason: reason || "API rate limit"
          },
          updatedAt: new Date()
        }
      },
      {
        upsert: true,
        returnDocument: "after"
      }
    );

    lastBlockLogTime = Date.now();

    const minutes = Math.ceil(duration / 60000);

    console.log(
      `Cricket API protection activated for ${minutes} minutes.`
    );

    console.log(
      `API retry time: ${new Date(blockedUntil).toLocaleString()}`
    );
  } catch (error) {
    console.error(
      "Unable to persist quota protection:",
      error.message
    );

    throw new Error(
      "Quota restriction detected, but MongoDB could not save it. API access stopped."
    );
  }
};

// =====================================
// HANDLE API FAILURE
// =====================================

const handleApiFailure = async (data, fallbackMessage) => {
  const reason =
    data?.reason ||
    data?.message ||
    data?.error ||
    fallbackMessage;

  const lowerReason = String(reason).toLowerCase();

  if (
    lowerReason.includes("hits today exceeded") ||
    lowerReason.includes("daily limit") ||
    lowerReason.includes("quota exceeded") ||
    lowerReason.includes("daily quota")
  ) {
    await saveBlockState(
      DAILY_LIMIT_COOLDOWN,
      reason
    );
  } else if (
    lowerReason.includes("blocked") ||
    lowerReason.includes("rate limit") ||
    lowerReason.includes("too many requests")
  ) {
    await saveBlockState(
      BLOCK_COOLDOWN,
      reason
    );
  }

  throw new Error(String(reason));
};

// =====================================
// HANDLE AXIOS ERRORS
// =====================================

const handleAxiosError = async (error) => {
  const status = error.response?.status;
  const responseData = error.response?.data;

  const reason =
    responseData?.reason ||
    responseData?.message ||
    responseData?.error ||
    error.message ||
    "Cricket API request failed";

  const lowerReason = String(reason).toLowerCase();

  if (
    lowerReason.includes("hits today exceeded") ||
    lowerReason.includes("daily limit") ||
    lowerReason.includes("quota exceeded") ||
    lowerReason.includes("daily quota")
  ) {
    await saveBlockState(
      DAILY_LIMIT_COOLDOWN,
      reason
    );
  } else if (
    status === 429 ||
    lowerReason.includes("blocked") ||
    lowerReason.includes("rate limit") ||
    lowerReason.includes("too many requests")
  ) {
    await saveBlockState(
      BLOCK_COOLDOWN,
      reason
    );
  }

  throw new Error(String(reason));
};

// =====================================
// GET LIVE AND CURRENT MATCHES
// =====================================

const getLiveMatches = async () => {
  try {
    const isBlocked = await getBlockState();

    if (!matchCache) {
      const saved = await getSavedCache("cricket_matches");

      if (saved && Array.isArray(saved.data)) {
        matchCache = saved.data;
        matchCacheTime = new Date(saved.updatedAt).getTime();
      }
    }

    if (
      matchCache &&
      Date.now() - matchCacheTime < MATCH_CACHE_DURATION
    ) {
      console.log("Live matches: Cache used");
      return matchCache;
    }

    if (isBlocked) {
      if (matchCache) {
        console.log("API blocked: Returning old live matches");
        return matchCache;
      }

      throw new Error(
        "Cricket API quota protection is active."
      );
    }

    if (activeMatchRequest) {
      return await activeMatchRequest;
    }

    if (!API_URL || !API_KEY) {
      throw new Error(
        "Cricket API configuration is missing"
      );
    }

    activeMatchRequest = (async () => {
      try {
        const response = await axios.get(API_URL, {
          params: {
            apikey: API_KEY,
            offset: 0
          },
          timeout: 15000
        });

        const data = response.data;

        if (data?.status !== "success") {
          await handleApiFailure(
            data,
            "Cricket API request failed"
          );
        }

        matchCache = Array.isArray(data.data)
          ? data.data
          : [];

        matchCacheTime = Date.now();

        await saveCache(
          "cricket_matches",
          matchCache
        );

        console.log(
          `Live matches updated: ${matchCache.length}`
        );

        return matchCache;
      } catch (error) {
        if (error.response) {
          await handleAxiosError(error);
        }

        throw error;
      }
    })();

    try {
      return await activeMatchRequest;
    } finally {
      activeMatchRequest = null;
    }
  } catch (error) {
    console.error(
      "Live Match API Error:",
      error.message
    );

    if (matchCache) {
      console.log("Returning previously cached live matches");
      return matchCache;
    }

    throw error;
  }
};

// =====================================
// GET ALL MATCHES WITH PAGINATION
// =====================================

const getAllMatches = async () => {
  try {
    const isBlocked = await getBlockState();

    if (!allMatchesCache) {
      const saved = await getSavedCache(
        "cricket_all_matches"
      );

      if (saved && Array.isArray(saved.data)) {
        allMatchesCache = saved.data;

        allMatchesCacheTime = new Date(
          saved.updatedAt
        ).getTime();
      }
    }

    if (
      allMatchesCache &&
      Date.now() - allMatchesCacheTime <
        ALL_MATCHES_CACHE_DURATION
    ) {
      console.log("All matches: MongoDB cache used");
      return allMatchesCache;
    }

    if (isBlocked) {
      if (allMatchesCache) {
        console.log(
          "API blocked: Returning cached all matches"
        );

        return allMatchesCache;
      }

      throw new Error(
        "Cricket API quota protection is active."
      );
    }

    if (activeAllMatchesRequest) {
      return await activeAllMatchesRequest;
    }

    if (!ALL_MATCHES_API_URL || !API_KEY) {
      throw new Error(
        "Cricket API configuration is missing"
      );
    }

    activeAllMatchesRequest = (async () => {
      try {
        const allMatches = [];

        // Maximum four requests per refresh.
        for (
          let offset = 0;
          offset < 100;
          offset += 25
        ) {
          const response = await axios.get(
            ALL_MATCHES_API_URL,
            {
              params: {
                apikey: API_KEY,
                offset
              },
              timeout: 15000
            }
          );

          const data = response.data;

          if (data?.status !== "success") {
            await handleApiFailure(
              data,
              "Unable to fetch all cricket matches"
            );
          }

          const pageMatches = Array.isArray(data.data)
            ? data.data
            : [];

          allMatches.push(...pageMatches);

          if (pageMatches.length < 25) {
            break;
          }
        }

        allMatchesCache = allMatches;
        allMatchesCacheTime = Date.now();

        await saveCache(
          "cricket_all_matches",
          allMatchesCache
        );

        console.log(
          `All cricket matches updated: ${allMatchesCache.length}`
        );

        return allMatchesCache;
      } catch (error) {
        if (error.response) {
          await handleAxiosError(error);
        }

        throw error;
      }
    })();

    try {
      return await activeAllMatchesRequest;
    } finally {
      activeAllMatchesRequest = null;
    }
  } catch (error) {
    console.error(
      "All Matches API Error:",
      error.message
    );

    if (allMatchesCache) {
      console.log("Returning previously cached all matches");
      return allMatchesCache;
    }

    throw error;
  }
};

// =====================================
// GET UPCOMING MATCHES
// =====================================

const getUpcomingMatches = async () => {
  const matches = await getAllMatches();

  return matches.filter((match) => {
    return (
      match.matchStarted === false &&
      match.matchEnded === false
    );
  });
};

// =====================================
// GET COMPLETED MATCHES
// =====================================

const getCompletedMatches = async () => {
  const matches = await getAllMatches();

  return matches.filter((match) => {
    return match.matchEnded === true;
  });
};

// =====================================
// GET MATCH SCORECARD
// =====================================

const getMatchScorecard = async (matchId) => {
  try {
    if (!matchId) {
      throw new Error("Match ID is required");
    }

    const isBlocked = await getBlockState();

    const memoryEntry = scorecardMemoryCache.get(matchId);

    if (
      memoryEntry &&
      Date.now() - memoryEntry.time <
        SCORECARD_CACHE_DURATION
    ) {
      console.log("Scorecard: Memory cache used");
      return memoryEntry.data;
    }

    const cacheKey = `scorecard_${matchId}`;

    const saved = await getSavedCache(cacheKey);

    if (
      saved &&
      Date.now() - new Date(saved.updatedAt).getTime() <
        SCORECARD_CACHE_DURATION
    ) {
      scorecardMemoryCache.set(matchId, {
        data: saved.data,
        time: new Date(saved.updatedAt).getTime()
      });

      console.log("Scorecard: MongoDB cache used");

      return saved.data;
    }

    if (isBlocked) {
      if (memoryEntry?.data) {
        return memoryEntry.data;
      }

      if (saved?.data) {
        console.log(
          "Scorecard: Returning old cached data"
        );

        return saved.data;
      }

      throw new Error(
        "Cricket API quota protection is active."
      );
    }

    if (scorecardRequests.has(matchId)) {
      return await scorecardRequests.get(matchId);
    }

    if (!API_KEY) {
      throw new Error("Cricket API key is missing");
    }

    const request = (async () => {
      try {
        const response = await axios.get(
          "https://api.cricapi.com/v1/match_scorecard",
          {
            params: {
              apikey: API_KEY,
              offset: 0,
              id: matchId
            },
            timeout: 15000
          }
        );

        const data = response.data;

        if (data?.status !== "success") {
          await handleApiFailure(
            data,
            "Unable to fetch scorecard"
          );
        }

        const scorecard = data.data;

        scorecardMemoryCache.set(matchId, {
          data: scorecard,
          time: Date.now()
        });

        await saveCache(cacheKey, scorecard);

        console.log(
          `Scorecard cached: ${matchId}`
        );

        return scorecard;
      } catch (error) {
        if (error.response) {
          await handleAxiosError(error);
        }

        throw error;
      }
    })();

    scorecardRequests.set(matchId, request);

    return await request;
  } catch (error) {
    console.error(
      "Scorecard API Error:",
      error.message
    );

    const memoryEntry = scorecardMemoryCache.get(matchId);

    if (memoryEntry?.data) {
      console.log("Scorecard: Returning old memory cache");
      return memoryEntry.data;
    }

    if (matchId) {
      const saved = await getSavedCache(
        `scorecard_${matchId}`
      );

      if (saved?.data) {
        console.log("Scorecard: Returning old MongoDB cache");
        return saved.data;
      }
    }

    throw error;
  } finally {
    if (matchId) {
      scorecardRequests.delete(matchId);
    }
  }
};

// =====================================
// EXPORT FUNCTIONS
// =====================================

module.exports = {
  getLiveMatches,
  getAllMatches,
  getUpcomingMatches,
  getCompletedMatches,
  getMatchScorecard
};
