
const WebSocket = require("ws");
const jwt = require("jsonwebtoken");

const User = require("./models/User");
const ChatMessage = require("./models/ChatMessage");
const BallEvent = require("./models/BallEvent");
const Match = require("./models/Match");
const Notification = require("./models/Notification");

const {
  moderateChatMessage
} = require("./services/chatModerationService");

const {
  checkChatRateLimit
} = require("./services/chatRateLimitService");

let wss;

const AUTH_TIMEOUT = 5000;
const SESSION_CHECK_INTERVAL = 15000;
const REPLAY_BATCH_SIZE = 250;
const MAX_PENDING_BALL_EVENTS = 1000;
const MAX_PENDING_AI_COMMENTARIES = 1000;

const ALLOWED_REACTIONS = ["❤️", "😂", "👍", "🔥"];

const ALLOWED_NOTIFICATION_TYPES = [
  "wicket",
  "four",
  "six",
  "innings_break",
  "match_result"
];

// =====================================
// SEND MESSAGE
// =====================================

function sendToSocket(socket, data) {
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    return false;
  }

  try {
    socket.send(JSON.stringify(data));
    return true;
  } catch (error) {
    console.error("WebSocket send error:", error.message);
    return false;
  }
}

// =====================================
// REPLAY CANCELLATION
// =====================================

function cancelReplay(socket) {
  if (!socket) return;

  socket.replayCancelled = true;
  socket.replaying = false;

  socket.pendingBallEvents = [];
  socket.pendingAICommentaries = [];
}

function isReplayCancelled(socket) {
  return (
    !socket ||
    socket.replayCancelled === true ||
    socket.readyState !== WebSocket.OPEN
  );
}

// =====================================
// SEND AI COMMENTARY EVENT
// =====================================

function sendAICommentary(socket, commentary) {
  if (!commentary || !Number.isSafeInteger(commentary.seq)) {
    return false;
  }

  if (socket.replayedAISequences.has(commentary.seq)) {
    return true;
  }

  const sent = sendToSocket(socket, {
    type: "ai_commentary",
    matchId: socket.matchId,
    seq: commentary.seq,
    innings: commentary.innings,
    overBall: commentary.overBall,
    commentary: commentary.commentary,
    matchInstanceId: commentary.matchInstanceId || null,
    replayed: commentary.replayed === true
  });

  if (sent) {
    socket.replayedAISequences.add(commentary.seq);
  }

  return sent;
}

// =====================================
// INITIALIZE WEBSOCKET
// =====================================

function initializeWebSocket(server) {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing");
  }

  wss = new WebSocket.Server({
    server,
    path: "/ws",
    maxPayload: 10 * 1024
  });

  console.log("WebSocket server initialized");

  wss.on("connection", (socket, request) => {
    const url = new URL(request.url, "http://localhost");
    const matchId = url.searchParams.get("matchId") || "demo";

    const requestedSince = Number(
      url.searchParams.get("since") || 0
    );

    const since = Number.isSafeInteger(requestedSince)
      ? Math.max(0, requestedSince)
      : 0;

    socket.matchId = matchId;
    socket.isAuthenticated = false;
    socket.authInProgress = false;
    socket.user = null;
    socket.replaying = false;
    socket.replayCancelled = false;

    socket.pendingBallEvents = [];
    socket.pendingAICommentaries = [];
    socket.replayedAISequences = new Set();

    let sessionTimer = null;

    console.log("WebSocket client connected:", matchId);

    const authTimer = setTimeout(() => {
      if (!socket.isAuthenticated) {
        socket.close(1008, "Authentication required");
      }
    }, AUTH_TIMEOUT);

    socket.on("message", async (message) => {

      // =====================================
      // AUTHENTICATION
      // =====================================

      if (!socket.isAuthenticated) {
        if (socket.authInProgress) return;

        socket.authInProgress = true;

        try {
          const data = JSON.parse(message.toString());

          if (
            data.type !== "authenticate" ||
            typeof data.token !== "string" ||
            !data.token
          ) {
            socket.close(1008, "Invalid authentication request");
            return;
          }

          const decoded = jwt.verify(
            data.token,
            process.env.JWT_SECRET
          );

          if (
            !decoded.id ||
            typeof decoded.tokenVersion !== "number"
          ) {
            socket.close(1008, "Invalid token payload");
            return;
          }

          const user = await User.findById(decoded.id)
            .select("_id name role tokenVersion");

          if (!user) {
            socket.close(1008, "User not found");
            return;
          }

          if (decoded.tokenVersion !== user.tokenVersion) {
            socket.close(1008, "Session expired");
            return;
          }

          if (socket.readyState !== WebSocket.OPEN) return;

          socket.user = {
            id: user._id.toString(),
            name: user.name || "Fan",
            role: user.role || "user",
            tokenVersion: user.tokenVersion
          };

          socket.isAuthenticated = true;
          socket.replaying = matchId !== "chat";
          socket.replayCancelled = false;

          clearTimeout(authTimer);

          sendToSocket(socket, {
            type: "connected",
            matchId,
            since,
            userId: socket.user.id,
            role: socket.user.role
          });

          console.log(`Authenticated: ${socket.user.name}`);

          broadcastPresence();

          if (matchId !== "chat") {
            await replayMissedBalls(socket, since);
          }

          if (matchId === "chat") {
            await sendPinnedMessages(socket);
          }

          if (socket.readyState !== WebSocket.OPEN) return;

          // =====================================
          // SESSION REVALIDATION
          // =====================================

          sessionTimer = setInterval(async () => {
            try {
              if (socket.readyState !== WebSocket.OPEN) {
                clearInterval(sessionTimer);
                return;
              }

              const currentUser = await User.findById(
                socket.user.id
              ).select("_id tokenVersion");

              if (
                !currentUser ||
                currentUser.tokenVersion !== socket.user.tokenVersion
              ) {
                clearInterval(sessionTimer);
                socket.close(1008, "Session expired");
              }
            } catch (error) {
              console.error(
                "Session verification error:",
                error.message
              );

              clearInterval(sessionTimer);
              socket.close(1011, "Session verification failed");
            }
          }, SESSION_CHECK_INTERVAL);

        } catch (error) {
          clearTimeout(authTimer);

          console.log(
            "WebSocket authentication failed:",
            error.message
          );

          if (socket.readyState === WebSocket.OPEN) {
            socket.close(1008, "Invalid or expired token");
          }
        } finally {
          socket.authInProgress = false;
        }

        return;
      }

      // =====================================
      // AUTHENTICATED EVENTS
      // =====================================

      try {
        const data = JSON.parse(message.toString());

        if (!data || typeof data.type !== "string") return;

        // =====================================
        // TYPING INDICATOR
        // =====================================

        if (data.type === "chat:typing") {
          if (socket.matchId !== "chat") return;
          if (typeof data.isTyping !== "boolean") return;

          const typingMessage = {
            type: "chat:typing",
            senderId: socket.user.id,
            senderName: socket.user.name,
            isTyping: data.isTyping
          };

          wss.clients.forEach((client) => {
            if (
              client !== socket &&
              client.readyState === WebSocket.OPEN &&
              client.isAuthenticated &&
              client.matchId === "chat"
            ) {
              sendToSocket(client, typingMessage);
            }
          });

          return;
        }

        // =====================================
        // EDIT CHAT MESSAGE
        // =====================================

        if (data.type === "chat:edit") {
          if (socket.matchId !== "chat") return;

          if (
            typeof data.messageId !== "string" ||
            !/^[a-f\d]{24}$/i.test(data.messageId)
          ) {
            sendToSocket(socket, {
              type: "chat:error",
              message: "Invalid message ID"
            });
            return;
          }

          if (typeof data.text !== "string") {
            sendToSocket(socket, {
              type: "chat:error",
              message: "Invalid message text"
            });
            return;
          }

          const updatedText = data.text.trim();

          if (!updatedText || updatedText.length > 500) {
            sendToSocket(socket, {
              type: "chat:error",
              message: "Message must contain 1 to 500 characters"
            });
            return;
          }

          const updatedMessage = await ChatMessage.findOneAndUpdate(
            {
              _id: data.messageId,
              user: socket.user.id
            },
            {
              $set: {
                text: updatedText,
                isEdited: true,
                editedAt: new Date()
              }
            },
            {
              new: true,
              runValidators: true
            }
          ).populate("replyTo", "senderName text");

          if (!updatedMessage) {
            const existingMessage = await ChatMessage.findById(
              data.messageId
            ).select("_id");

            sendToSocket(socket, {
              type: "chat:error",
              message: existingMessage
                ? "You can only edit your own messages"
                : "Message not found"
            });

            return;
          }

          broadcastToChat(JSON.stringify({
            type: "chat:edited",
            message: {
              _id: updatedMessage._id.toString(),
              user: updatedMessage.user.toString(),
              senderName: updatedMessage.senderName,
              text: updatedMessage.text,
              createdAt: updatedMessage.createdAt,
              isEdited: updatedMessage.isEdited,
              editedAt: updatedMessage.editedAt,
              isPinned: updatedMessage.isPinned || false,
              pinnedAt: updatedMessage.pinnedAt || null,

              replyTo: updatedMessage.replyTo
                ? {
                    _id: updatedMessage.replyTo._id.toString(),
                    senderName: updatedMessage.replyTo.senderName,
                    text: updatedMessage.replyTo.text
                  }
                : null,

              reactions: (updatedMessage.reactions || []).map(
                (reaction) => ({
                  user: reaction.user.toString(),
                  emoji: reaction.emoji
                })
              )
            }
          }));

          console.log(`Chat message edited by ${socket.user.name}`);
          return;
        }

        // =====================================
        // PIN / UNPIN CHAT MESSAGE
        // =====================================

        if (
          data.type === "chat:pin" ||
          data.type === "chat:unpin"
        ) {
          if (socket.matchId !== "chat") return;

          if (
            typeof data.messageId !== "string" ||
            !/^[a-f\d]{24}$/i.test(data.messageId)
          ) {
            sendToSocket(socket, {
              type: "chat:error",
              message: "Invalid message ID"
            });
            return;
          }

          const chatMessage = await ChatMessage.findById(
            data.messageId
          );

          if (!chatMessage) {
            sendToSocket(socket, {
              type: "chat:error",
              message: "Message not found"
            });
            return;
          }

          const isOwner =
            chatMessage.user.toString() === socket.user.id;

          const isAdmin = socket.user.role === "admin";

          if (!isOwner && !isAdmin) {
            sendToSocket(socket, {
              type: "chat:error",
              message: "Only the message owner or admin can pin or unpin this message"
            });
            return;
          }

          const shouldPin = data.type === "chat:pin";

          const updatedMessage = await ChatMessage.findByIdAndUpdate(
            data.messageId,
            {
              $set: {
                isPinned: shouldPin,
                pinnedAt: shouldPin ? new Date() : null,
                pinnedBy: shouldPin ? socket.user.id : null
              }
            },
            {
              new: true,
              runValidators: true
            }
          );

          if (!updatedMessage) {
            sendToSocket(socket, {
              type: "chat:error",
              message: "Unable to update pinned message"
            });
            return;
          }

          broadcastToChat(JSON.stringify({
            type: "chat:pinUpdated",
            action: shouldPin ? "pinned" : "unpinned",
            message: {
              _id: updatedMessage._id.toString(),
              user: updatedMessage.user.toString(),
              senderName: updatedMessage.senderName,
              text: updatedMessage.text,
              createdAt: updatedMessage.createdAt,
              isPinned: updatedMessage.isPinned,
              pinnedAt: updatedMessage.pinnedAt,
              pinnedBy: updatedMessage.pinnedBy
                ? updatedMessage.pinnedBy.toString()
                : null
            }
          }));

          console.log(
            `Chat message ${shouldPin ? "pinned" : "unpinned"} by ${socket.user.name}`
          );

          return;
        }

        // =====================================
        // DELETE CHAT MESSAGE
        // =====================================

        if (data.type === "chat:delete") {
          if (socket.matchId !== "chat") return;

          if (
            typeof data.messageId !== "string" ||
            !/^[a-f\d]{24}$/i.test(data.messageId)
          ) {
            sendToSocket(socket, {
              type: "chat:error",
              message: "Invalid message ID"
            });
            return;
          }

          const chatMessage = await ChatMessage.findById(
            data.messageId
          ).select("_id user");

          if (!chatMessage) {
            sendToSocket(socket, {
              type: "chat:error",
              message: "Message not found"
            });
            return;
          }

          const isOwner =
            chatMessage.user.toString() === socket.user.id;

          const isAdmin = socket.user.role === "admin";

          if (!isOwner && !isAdmin) {
            sendToSocket(socket, {
              type: "chat:error",
              message: "You cannot delete this message"
            });
            return;
          }

          const deletedMessage = await ChatMessage.findOneAndDelete({
            _id: data.messageId,
            ...(isAdmin ? {} : { user: socket.user.id })
          });

          if (!deletedMessage) {
            sendToSocket(socket, {
              type: "chat:error",
              message: "Unable to delete message"
            });
            return;
          }

          broadcastToChat(JSON.stringify({
            type: "chat:deleted",
            messageId: data.messageId,
            deletedBy: socket.user.id
          }));

          console.log(`Chat message deleted by ${socket.user.name}`);
          return;
        }

        // =====================================
        // MESSAGE REACTION
        // =====================================

        if (data.type === "chat:reaction") {
          if (socket.matchId !== "chat") return;

          if (
            typeof data.messageId !== "string" ||
            !/^[a-f\d]{24}$/i.test(data.messageId)
          ) {
            sendToSocket(socket, {
              type: "chat:error",
              message: "Invalid message ID"
            });
            return;
          }

          if (!ALLOWED_REACTIONS.includes(data.emoji)) {
            sendToSocket(socket, {
              type: "chat:error",
              message: "Invalid reaction"
            });
            return;
          }

          const chatMessage = await ChatMessage.findById(
            data.messageId
          );

          if (!chatMessage) {
            sendToSocket(socket, {
              type: "chat:error",
              message: "Message not found"
            });
            return;
          }

          if (!Array.isArray(chatMessage.reactions)) {
            chatMessage.reactions = [];
          }

          const existingIndex = chatMessage.reactions.findIndex(
            (reaction) =>
              reaction.user.toString() === socket.user.id
          );

          let action;

          if (existingIndex !== -1) {
            const existingReaction =
              chatMessage.reactions[existingIndex];

            if (existingReaction.emoji === data.emoji) {
              chatMessage.reactions.splice(existingIndex, 1);
              action = "removed";
            } else {
              existingReaction.emoji = data.emoji;
              action = "updated";
            }
          } else {
            chatMessage.reactions.push({
              user: socket.user.id,
              emoji: data.emoji
            });

            action = "added";
          }

          await chatMessage.save();

          broadcastToChat(JSON.stringify({
            type: "chat:reaction",
            messageId: chatMessage._id.toString(),
            reactions: chatMessage.reactions.map((reaction) => ({
              user: reaction.user.toString(),
              emoji: reaction.emoji
            })),
            action,
            senderId: socket.user.id
          }));

          return;
        }

        // =====================================
        // SEND CHAT MESSAGE
        // =====================================

        if (data.type !== "chat:send") return;
        if (socket.matchId !== "chat") return;
        if (typeof data.text !== "string") return;

        const text = data.text.trim();

        if (!text || text.length > 500) {
          sendToSocket(socket, {
            type: "chat:error",
            message: "Message must contain 1 to 500 characters"
          });
          return;
        }

        const rateLimit = checkChatRateLimit(socket.user.id);

        if (!rateLimit.allowed) {
          sendToSocket(socket, {
            type: "chat:error",
            code: "CHAT_RATE_LIMIT",
            message: "You can send only 5 messages every 10 seconds",
            retryAfterMs: rateLimit.retryAfterMs
          });
          return;
        }

        let isSafe;

        try {
          isSafe = await moderateChatMessage(text);
        } catch (moderationError) {
          console.error(
            "Chat moderation error:",
            moderationError.message
          );

          sendToSocket(socket, {
            type: "chat:error",
            code: "CHAT_MODERATION_UNAVAILABLE",
            message: "Chat moderation is temporarily unavailable. Please try again."
          });
          return;
        }

        if (!isSafe) {
          sendToSocket(socket, {
            type: "chat:error",
            code: "CHAT_MESSAGE_BLOCKED",
            message: "Your message was blocked by chat moderation"
          });
          return;
        }

        let replyTo = null;

        if (data.replyTo !== undefined && data.replyTo !== null) {
          if (
            typeof data.replyTo !== "string" ||
            !/^[a-f\d]{24}$/i.test(data.replyTo)
          ) {
            sendToSocket(socket, {
              type: "chat:error",
              message: "Invalid reply message ID"
            });
            return;
          }

          const originalMessage = await ChatMessage.findById(
            data.replyTo
          ).select("_id");

          if (!originalMessage) {
            sendToSocket(socket, {
              type: "chat:error",
              message: "Original message not found"
            });
            return;
          }

          replyTo = originalMessage._id;
        }

        const savedMessage = await ChatMessage.create({
          user: socket.user.id,
          senderName: socket.user.name,
          text,
          reactions: [],
          replyTo,
          isPinned: false,
          pinnedAt: null,
          pinnedBy: null
        });

        await broadcastChat(savedMessage);

      } catch (error) {
        console.error("Chat message error:", error.message);

        sendToSocket(socket, {
          type: "chat:error",
          message: "Unable to process chat request"
        });
      }
    });

    // =====================================
    // DISCONNECT
    // =====================================

    socket.on("close", () => {
      clearTimeout(authTimer);

      if (sessionTimer) {
        clearInterval(sessionTimer);
      }

      cancelReplay(socket);
      socket.replayedAISequences.clear();

      broadcastPresence();

      console.log(`Client disconnected from match: ${matchId}`);
    });

    socket.on("error", (error) => {
      console.error("WebSocket client error:", error.message);
    });
  });

  return wss;
}

// =====================================
// REPLAY GAP NOTIFICATION
// =====================================

function sendReplayGap(
  socket,
  expectedSequence,
  availableSequence,
  latestSequence
) {
  sendToSocket(socket, {
    type: "replay:gap",
    matchId: socket.matchId,
    expectedSequence,
    availableSequence,
    latestSequence,
    message: "Some ball events are missing from replay history."
  });

  console.warn(
    `Replay gap for ${socket.matchId}. ` +
    `Expected: ${expectedSequence}, ` +
    `Available: ${availableSequence}, ` +
    `Latest: ${latestSequence}`
  );
}

// =====================================
// HISTORY TRUNCATED NOTIFICATION
// =====================================

function sendHistoryTruncated(
  socket,
  missingFrom,
  missingTo,
  availableSequence,
  latestSequence
) {
  sendToSocket(socket, {
    type: "replay:history-truncated",
    matchId: socket.matchId,
    missingFrom,
    missingTo,
    availableSequence,
    latestSequence,
    message: "Older ball history is unavailable. Replaying available events."
  });

  console.warn(
    `Replay history truncated for ${socket.matchId}. ` +
    `Missing: ${missingFrom}-${missingTo}. ` +
    `Starting from: ${availableSequence}`
  );
}

// =====================================
// REPLAY MISSED BALL EVENTS
// =====================================

async function replayMissedBalls(socket, since) {
  if (
    !socket ||
    socket.readyState !== WebSocket.OPEN ||
    !socket.isAuthenticated ||
    isReplayCancelled(socket)
  ) {
    return;
  }

  let lastSentSequence = since;

  socket.replayedAISequences.clear();

  try {
    const firstEvent = await BallEvent.findOne({
      matchId: socket.matchId
    })
      .sort({ seq: 1 })
      .select("seq")
      .lean();

    // IMPORTANT: Check cancellation after database query.
    if (isReplayCancelled(socket)) return;

    const latestMatch = await Match.collection.findOne(
      { matchId: socket.matchId },
      { projection: { lastSequence: 1 } }
    );

    if (isReplayCancelled(socket)) return;

    const latestSequence = latestMatch?.lastSequence || 0;

    if (firstEvent && since < firstEvent.seq - 1) {
      sendHistoryTruncated(
        socket,
        since + 1,
        firstEvent.seq - 1,
        firstEvent.seq,
        latestSequence
      );

      lastSentSequence = firstEvent.seq - 1;
    }

    while (
      socket.readyState === WebSocket.OPEN &&
      !isReplayCancelled(socket)
    ) {
      const events = await BallEvent.find({
        matchId: socket.matchId,
        seq: { $gt: lastSentSequence }
      })
        .sort({ seq: 1 })
        .limit(REPLAY_BATCH_SIZE)
        .lean();

      if (isReplayCancelled(socket)) return;
      if (!events.length) break;

      for (const event of events) {
        if (isReplayCancelled(socket)) return;
        if (event.seq <= lastSentSequence) continue;

        const expectedSequence = lastSentSequence + 1;

        if (event.seq !== expectedSequence) {
          const currentMatch = await Match.collection.findOne(
            { matchId: socket.matchId },
            { projection: { lastSequence: 1 } }
          );

          if (isReplayCancelled(socket)) return;

          sendReplayGap(
            socket,
            expectedSequence,
            event.seq,
            currentMatch?.lastSequence || event.seq
          );

          cancelReplay(socket);
          return;
        }

        const {
          _id,
          __v,
          createdAt,
          updatedAt,
          ...ball
        } = event;

        const sent = sendToSocket(socket, {
          type: "ball",
          matchId: socket.matchId,
          ...ball,
          replayed: true
        });

        if (!sent) return;

        lastSentSequence = event.seq;

        if (
          typeof event.aiCommentary === "string" &&
          event.aiCommentary.trim()
        ) {
          sendAICommentary(socket, {
            seq: event.seq,
            innings: event.innings,
            overBall: event.overBall,
            matchInstanceId: event.matchInstanceId,
            commentary: event.aiCommentary.trim(),
            replayed: true
          });
        }
      }

      if (events.length < REPLAY_BATCH_SIZE) break;
    }

    if (isReplayCancelled(socket)) return;

    const currentMatch = await Match.collection.findOne(
      { matchId: socket.matchId },
      { projection: { lastSequence: 1 } }
    );

    if (isReplayCancelled(socket)) return;

    const currentLatestSequence =
      currentMatch?.lastSequence || 0;

    if (currentLatestSequence > lastSentSequence) {
      sendReplayGap(
        socket,
        lastSentSequence + 1,
        null,
        currentLatestSequence
      );

      cancelReplay(socket);
      return;
    }

    // =====================================
    // FLUSH PENDING LIVE BALL EVENTS
    // =====================================

    if (isReplayCancelled(socket)) return;

    const pending = socket.pendingBallEvents || [];

    pending.sort((a, b) => a.seq - b.seq);

    for (const event of pending) {
      if (isReplayCancelled(socket)) return;
      if (event.seq <= lastSentSequence) continue;

      const expectedSequence = lastSentSequence + 1;

      if (event.seq !== expectedSequence) {
        const latest = await Match.collection.findOne(
          { matchId: socket.matchId },
          { projection: { lastSequence: 1 } }
        );

        if (isReplayCancelled(socket)) return;

        sendReplayGap(
          socket,
          expectedSequence,
          event.seq,
          latest?.lastSequence || event.seq
        );

        cancelReplay(socket);
        return;
      }

      const sent = sendToSocket(socket, {
        ...event,
        replayed: false
      });

      if (!sent) return;

      lastSentSequence = event.seq;
    }

    if (isReplayCancelled(socket)) return;

    socket.pendingBallEvents = [];

    // =====================================
    // FLUSH PENDING AI COMMENTARY
    // =====================================

    const pendingAI = socket.pendingAICommentaries || [];

    pendingAI.sort((a, b) => a.seq - b.seq);

    for (const commentary of pendingAI) {
      if (isReplayCancelled(socket)) return;

      if (
        socket.replayedAISequences.has(commentary.seq)
      ) {
        continue;
      }

      sendAICommentary(socket, {
        ...commentary,
        replayed: false
      });
    }

    if (isReplayCancelled(socket)) return;

    socket.pendingAICommentaries = [];
    socket.replaying = false;

    sendToSocket(socket, {
      type: "replay:complete",
      matchId: socket.matchId,
      lastSequence: lastSentSequence
    });

    console.log(
      `Ball and AI commentary replay completed for ${socket.user.name}. ` +
      `Last sequence: ${lastSentSequence}`
    );

  } catch (error) {
    // A cancelled replay must not send replay:error either.
    if (isReplayCancelled(socket)) return;

    console.error("Ball replay error:", error.message);

    sendToSocket(socket, {
      type: "replay:error",
      message: "Unable to replay missed balls"
    });

    cancelReplay(socket);
  }
}

// =====================================
// SEND PINNED MESSAGES
// =====================================

async function sendPinnedMessages(socket) {
  try {
    if (
      !socket ||
      socket.readyState !== WebSocket.OPEN ||
      !socket.isAuthenticated ||
      socket.matchId !== "chat"
    ) {
      return;
    }

    const pinnedMessages = await ChatMessage.find({
      isPinned: true
    })
      .sort({ pinnedAt: -1 })
      .limit(10)
      .select("_id user senderName text createdAt isPinned pinnedAt pinnedBy");

    if (socket.readyState !== WebSocket.OPEN) return;

    sendToSocket(socket, {
      type: "chat:pinnedList",
      messages: pinnedMessages.map((message) => ({
        _id: message._id.toString(),
        user: message.user.toString(),
        senderName: message.senderName,
        text: message.text,
        createdAt: message.createdAt,
        isPinned: message.isPinned,
        pinnedAt: message.pinnedAt,
        pinnedBy: message.pinnedBy
          ? message.pinnedBy.toString()
          : null
      }))
    });

  } catch (error) {
    console.error("Pinned messages loading error:", error.message);
  }
}

// =====================================
// BROADCAST TO CHAT
// =====================================

function broadcastToChat(message) {
  if (!wss) return;

  wss.clients.forEach((client) => {
    if (
      client.readyState === WebSocket.OPEN &&
      client.isAuthenticated &&
      client.matchId === "chat"
    ) {
      try {
        client.send(message);
      } catch (error) {
        console.error("Chat broadcast error:", error.message);
      }
    }
  });
}

// =====================================
// LIVE CRICKET SCORE BROADCAST
// =====================================

function broadcastBall(matchId, ball) {
  if (!wss) return;

  const message = {
    type: "ball",
    matchId,
    ...ball,
    serverSentAt: Date.now(),
    replayed: false
  };

  wss.clients.forEach((client) => {
    if (
      client.readyState === WebSocket.OPEN &&
      client.isAuthenticated &&
      client.matchId === matchId
    ) {
      if (client.replaying) {
        if (
          client.pendingBallEvents.length >=
          MAX_PENDING_BALL_EVENTS
        ) {
          cancelReplay(client);

          sendToSocket(client, {
            type: "replay:gap",
            matchId,
            expectedSequence: null,
            availableSequence: ball.seq,
            latestSequence: ball.seq,
            message: "Too many pending events. Reconnect to resync."
          });

          return;
        }

        client.pendingBallEvents.push(message);
        return;
      }

      sendToSocket(client, message);
    }
  });
}

// =====================================
// AI COMMENTARY BROADCAST
// =====================================

function broadcastAICommentary(matchId, commentaryData) {
  if (!wss || !commentaryData) return;

  if (
    !Number.isSafeInteger(commentaryData.seq) ||
    typeof commentaryData.commentary !== "string" ||
    !commentaryData.commentary.trim()
  ) {
    console.error("Invalid AI commentary payload");
    return;
  }

  const message = {
    seq: commentaryData.seq,
    innings: commentaryData.innings,
    overBall: commentaryData.overBall,
    commentary: commentaryData.commentary.trim(),
    matchInstanceId: commentaryData.matchInstanceId || null
  };

  wss.clients.forEach((client) => {
    if (
      client.readyState !== WebSocket.OPEN ||
      !client.isAuthenticated ||
      client.matchId !== matchId
    ) {
      return;
    }

    if (client.replaying) {
      if (
        client.pendingAICommentaries.length >=
        MAX_PENDING_AI_COMMENTARIES
      ) {
        cancelReplay(client);

        sendToSocket(client, {
          type: "replay:gap",
          matchId,
          expectedSequence: null,
          availableSequence: commentaryData.seq,
          latestSequence: commentaryData.seq,
          message: "Too many pending AI commentary events. Reconnect to resync."
        });

        return;
      }

      client.pendingAICommentaries.push(message);
      return;
    }

    sendAICommentary(client, {
      ...message,
      replayed: false
    });
  });
}

// =====================================
// LIVE MATCH NOTIFICATION BROADCAST
// =====================================

function broadcastNotification(matchId, notification) {
  if (!notification) return;

  if (!ALLOWED_NOTIFICATION_TYPES.includes(notification.type)) {
    console.error("Invalid match notification type");
    return;
  }

  const seq = Number.isSafeInteger(notification.seq)
    ? notification.seq
    : null;

  const innings = Number.isSafeInteger(notification.innings)
    ? notification.innings
    : null;

  const eventId =
    notification.eventId ||
    (
      seq !== null
        ? `${matchId}:${notification.type}:seq:${seq}`
        : `${matchId}:${notification.type}:innings:${innings || 0}:${Date.now()}`
    );

  const createdAt = new Date();

  const message = {
    type: "match:notification",
    matchId,
    notification: {
      id: `${notification.type}-${seq || Date.now()}`,
      type: notification.type,
      title: notification.title,
      message: notification.message,
      seq,
      innings,
      createdAt
    }
  };

  if (wss) {
    wss.clients.forEach((client) => {
      if (
        client.readyState === WebSocket.OPEN &&
        client.isAuthenticated &&
        client.matchId === matchId
      ) {
        sendToSocket(client, message);
      }
    });
  }

  void (async () => {
    try {
      const users = await User.find({})
        .select("_id")
        .lean();

      if (!users.length) return;

      const operations = users.map((user) => ({
        updateOne: {
          filter: {
            user: user._id,
            eventId
          },
          update: {
            $setOnInsert: {
              user: user._id,
              eventId,
              matchId,
              type: notification.type,
              title: notification.title,
              message: notification.message,
              seq,
              innings,
              isRead: false
            }
          },
          upsert: true
        }
      }));

      await Notification.bulkWrite(operations, {
        ordered: false
      });

      console.log(
        `Notification saved: ${notification.type} | Users: ${users.length}`
      );

    } catch (error) {
      console.error(
        "Notification persistence error:",
        error.message
      );
    }
  })();
}

// =====================================
// FAN CHAT BROADCAST
// =====================================

async function broadcastChat(savedMessage) {
  if (!wss) return;

  const fullMessage = await ChatMessage.findById(
    savedMessage._id
  ).populate("replyTo", "senderName text");

  if (!fullMessage) return;

  const message = JSON.stringify({
    type: "chat:message",

    message: {
      _id: fullMessage._id.toString(),
      user: fullMessage.user.toString(),
      senderName: fullMessage.senderName,
      text: fullMessage.text,
      createdAt: fullMessage.createdAt,
      isEdited: fullMessage.isEdited || false,
      editedAt: fullMessage.editedAt || null,
      isPinned: fullMessage.isPinned || false,
      pinnedAt: fullMessage.pinnedAt || null,
      pinnedBy: fullMessage.pinnedBy
        ? fullMessage.pinnedBy.toString()
        : null,

      replyTo: fullMessage.replyTo
        ? {
            _id: fullMessage.replyTo._id.toString(),
            senderName: fullMessage.replyTo.senderName,
            text: fullMessage.replyTo.text
          }
        : null,

      reactions: (fullMessage.reactions || []).map((reaction) => ({
        user: reaction.user.toString(),
        emoji: reaction.emoji
      }))
    }
  });

  broadcastToChat(message);
}

// =====================================
// ONLINE CHAT CONNECTIONS
// =====================================

function broadcastPresence() {
  if (!wss) return;

  const chatClients = [...wss.clients].filter(
    (client) =>
      client.readyState === WebSocket.OPEN &&
      client.isAuthenticated &&
      client.matchId === "chat"
  );

  const message = {
    type: "chat:presence",
    onlineUsers: chatClients.length
  };

  chatClients.forEach((client) => {
    sendToSocket(client, message);
  });
}

// =====================================
// EXPORTS
// =====================================

module.exports = {
  initializeWebSocket,
  broadcastBall,
  broadcastAICommentary,
  broadcastNotification,
  broadcastChat,
  broadcastPresence
};
