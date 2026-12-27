
const CHAT_RATE_LIMIT = 5;
const CHAT_RATE_WINDOW_MS = 10 * 1000;

const chatRateLimits = new Map();

function checkChatRateLimit(userId) {
  const now = Date.now();
  const key = String(userId);

  const windowStart = now - CHAT_RATE_WINDOW_MS;

  const recentMessages = (chatRateLimits.get(key) || [])
    .filter((timestamp) => timestamp > windowStart);

  if (recentMessages.length >= CHAT_RATE_LIMIT) {
    chatRateLimits.set(key, recentMessages);

    return {
      allowed: false,
      retryAfterMs: Math.max(
        0,
        recentMessages[0] + CHAT_RATE_WINDOW_MS - now
      )
    };
  }

  recentMessages.push(now);
  chatRateLimits.set(key, recentMessages);

  // Clean old user records periodically
  if (chatRateLimits.size > 10000) {
    for (const [id, timestamps] of chatRateLimits.entries()) {
      const activeTimestamps = timestamps.filter(
        (timestamp) => timestamp > windowStart
      );

      if (activeTimestamps.length > 0) {
        chatRateLimits.set(id, activeTimestamps);
      } else {
        chatRateLimits.delete(id);
      }
    }
  }

  return {
    allowed: true,
    retryAfterMs: 0
  };
}

module.exports = {
  checkChatRateLimit
};
