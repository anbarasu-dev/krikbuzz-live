
require("dotenv").config();

const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const http = require("http");
const WebSocket = require("ws");

const Match = require("./models/Match");
const BallEvent = require("./models/BallEvent");
const User = require("./models/User");

const {
  initializeWebSocket,
  broadcastBall
} = require("./websocket");

const TEST_DB =
  "mongodb://127.0.0.1:27017/krikbuzz_gap_test";

const MATCH_ID = "live-during-replay-test";
const MATCH_INSTANCE_ID = "live-replay-instance-1";
const TEST_EMAIL = "live-replay-test@example.com";

const BACKLOG_SIZE = 6000;
const LIVE_EVENTS = 3;
const REPLAY_DELAY_MS = 1500;
const INJECTION_DELAY_MS = 100;
const TIMEOUT = 60000;

let server;
let socket;

let originalFindOne;
let originalFind;
let originalMatchFindOne;

let finished = false;
let replayQueryDelayed = false;

const receivedMessages = [];

// =====================================
// HELPERS
// =====================================

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// =====================================
// SEED TEST DATA
// =====================================

async function seedTestData() {
  await Match.deleteMany({ matchId: MATCH_ID });
  await BallEvent.deleteMany({ matchId: MATCH_ID });
  await User.deleteMany({ email: TEST_EMAIL });

  const user = await User.create({
    name: "Live Replay Tester",
    email: TEST_EMAIL,
    password: "temporary-test-password",
    role: "user",
    tokenVersion: 0
  });

  await Match.collection.insertOne({
    matchId: MATCH_ID,
    team1: {
      name: "Test Team A",
      shortName: "TMA",
      score: 0,
      wickets: 0,
      overs: 0
    },
    team2: {
      name: "Test Team B",
      shortName: "TMB",
      score: 0,
      wickets: 0,
      overs: 0
    },
    format: "T20",
    status: "live",
    currentInnings: 1,
    lastSequence: BACKLOG_SIZE,
    createdAt: new Date(),
    updatedAt: new Date()
  });

  const events = [];

  for (let i = 1; i <= BACKLOG_SIZE; i++) {
    events.push({
      matchId: MATCH_ID,
      matchInstanceId: MATCH_INSTANCE_ID,
      seq: i,
      innings: 1,
      over: Math.floor((i - 1) / 6),
      ball: ((i - 1) % 6) + 1,
      runs: 1,
      commentary: `Historical test ball ${i}`,
      createdAt: new Date(),
      updatedAt: new Date()
    });
  }

  console.log("Creating historical events...");

  await BallEvent.insertMany(events, {
    ordered: true
  });

  console.log(
    "Historical events created:",
    events.length
  );

  return user;
}

// =====================================
// DELAY FIRST REPLAY QUERY
// =====================================

function delayReplayQueries() {
  originalFind = BallEvent.find;
  originalFindOne = BallEvent.findOne;
  originalMatchFindOne = Match.findOne;

  BallEvent.find = function (...args) {
    return originalFind.apply(this, args);
  };

  Match.findOne = function (...args) {
    return originalMatchFindOne.apply(this, args);
  };

  BallEvent.findOne = function (...args) {
    const query = originalFindOne.apply(this, args);

    const originalLean = query.lean.bind(query);

    query.lean = function (...leanArgs) {
      if (replayQueryDelayed) {
        return originalLean(...leanArgs);
      }

      replayQueryDelayed = true;

      console.log(
        `Holding first replay query for ${REPLAY_DELAY_MS}ms...`
      );

      return new Promise((resolve, reject) => {
        setTimeout(() => {
          originalLean(...leanArgs).then(
            resolve,
            reject
          );
        }, REPLAY_DELAY_MS);
      });
    };

    return query;
  };
}

// =====================================
// RUN TEST
// =====================================

async function runTest() {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET missing in .env");
  }

  await mongoose.connect(TEST_DB);

  console.log("Connected to isolated database.");

  const user = await seedTestData();

  delayReplayQueries();

  const token = jwt.sign(
    {
      id: user._id.toString(),
      tokenVersion: user.tokenVersion
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "2m"
    }
  );

  server = http.createServer();

  initializeWebSocket(server);

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const port = server.address().port;

  console.log("Test WebSocket port:", port);

  socket = new WebSocket(
    `ws://127.0.0.1:${port}/ws?matchId=${MATCH_ID}&since=0`
  );

  let authenticated = false;
  let replayCompleted = false;
  let liveInjected = false;

  const receivedReplay = [];
  const receivedLive = [];
  const allReceived = [];

  return new Promise(resolve => {
    const timer = setTimeout(() => {
      finish(false, "Test timed out.");
    }, TIMEOUT);

    function finish(success, reason = "") {
      if (finished) return;

      finished = true;

      clearTimeout(timer);

      const replayDuplicates =
        receivedReplay.length -
        new Set(receivedReplay).size;

      const liveDuplicates =
        receivedLive.length -
        new Set(receivedLive).size;

      const allDuplicates =
        allReceived.length -
        new Set(allReceived).size;

      const historicalCorrect =
        receivedReplay.length === BACKLOG_SIZE &&
        receivedReplay.every(
          (seq, index) => seq === index + 1
        );

      const liveCorrect =
        receivedLive.length === LIVE_EVENTS &&
        receivedLive.every(
          (seq, index) =>
            seq === BACKLOG_SIZE + index + 1
        );

      let gaps = 0;

      for (let i = 1; i < allReceived.length; i++) {
        if (
          allReceived[i] !==
          allReceived[i - 1] + 1
        ) {
          gaps++;
        }
      }

      const passed =
        success &&
        authenticated &&
        replayCompleted &&
        liveInjected &&
        historicalCorrect &&
        liveCorrect &&
        allReceived.length ===
          BACKLOG_SIZE + LIVE_EVENTS &&
        replayDuplicates === 0 &&
        liveDuplicates === 0 &&
        allDuplicates === 0 &&
        gaps === 0;

      console.log(
        "\n======= LIVE DURING REPLAY RESULTS ======="
      );

      console.log("Authenticated:", authenticated);
      console.log("Replay completed:", replayCompleted);
      console.log("Live injection performed:", liveInjected);

      console.log(
        "Historical expected:",
        BACKLOG_SIZE
      );

      console.log(
        "Historical received:",
        receivedReplay.length
      );

      console.log(
        "Historical sequence correct:",
        historicalCorrect
      );

      console.log(
        "Live events expected:",
        LIVE_EVENTS
      );

      console.log(
        "Live events received:",
        receivedLive.length
      );

      console.log("Live sequence correct:", liveCorrect);

      console.log(
        "Replay duplicates:",
        replayDuplicates
      );

      console.log(
        "Live duplicates:",
        liveDuplicates
      );

      console.log(
        "Total duplicates:",
        allDuplicates
      );

      console.log(
        "Combined sequence gaps:",
        gaps
      );

      console.log(
        "Total events received:",
        allReceived.length
      );

      console.log(
        "========================================="
      );

      if (reason) {
        console.log("Reason:", reason);
      }

      console.log(
        "\nLIVE DURING REPLAY TEST:",
        passed ? "PASSED" : "FAILED"
      );

      if (!passed) {
        process.exitCode = 1;
      }

      if (
        socket &&
        socket.readyState === WebSocket.OPEN
      ) {
        socket.close();
      }

      resolve();
    }

    function maybeFinish() {
      if (
        replayCompleted &&
        receivedLive.length === LIVE_EVENTS
      ) {
        finish(true);
      }
    }

    function injectLiveEvents() {
      if (liveInjected || finished) return;

      liveInjected = true;

      console.log(
        "\nReplay is active. Injecting live events..."
      );

      for (let i = 1; i <= LIVE_EVENTS; i++) {
        const seq = BACKLOG_SIZE + i;

        broadcastBall(MATCH_ID, {
          seq,
          innings: 1,
          over: Math.floor((seq - 1) / 6),
          ball: ((seq - 1) % 6) + 1,
          runs: 1,
          commentary: `Live during replay ${i}`
        });
      }

      console.log(
        `${LIVE_EVENTS} live events injected.`
      );
    }

    // =====================================
    // WEBSOCKET EVENTS
    // =====================================

    socket.on("open", () => {
      console.log("WebSocket connected.");

      socket.send(JSON.stringify({
        type: "authenticate",
        token
      }));
    });

    socket.on("message", raw => {
      if (finished) return;

      let message;

      try {
        message = JSON.parse(raw.toString());
      } catch {
        return;
      }

      receivedMessages.push(message);

      if (message.type === "connected") {
        authenticated = true;

        console.log("Authenticated.");

        // The server has accepted the socket.
        // Inject while replay is being held by the
        // delayed first database query.
        setTimeout(
          injectLiveEvents,
          INJECTION_DELAY_MS
        );

        return;
      }

      if (message.type === "ball") {
        const seq = Number(message.seq);

        if (!Number.isSafeInteger(seq)) return;

        allReceived.push(seq);

        if (message.replayed === true) {
          receivedReplay.push(seq);
        } else {
          receivedLive.push(seq);

          console.log(
            "Received queued live event:",
            seq
          );
        }

        maybeFinish();

        return;
      }

      if (
        message.type === "replay:gap" ||
        message.type === "replay:error"
      ) {
        finish(
          false,
          `Server reported ${message.type}.`
        );

        return;
      }

      if (message.type === "replay:complete") {
        replayCompleted = true;

        console.log("Replay completed.");

        console.log(
          "Replay last sequence:",
          message.lastSequence
        );

        maybeFinish();
      }
    });

    socket.on("error", error => {
      console.error(
        "WEBSOCKET ERROR:",
        error.message
      );

      finish(false, error.message);
    });

    socket.on("close", (code, reason) => {
      console.error(
        "WEBSOCKET CLOSE CODE:",
        code
      );

      console.error(
        "WEBSOCKET CLOSE REASON:",
        reason.toString()
      );

      if (!finished) {
        finish(
          false,
          `Socket closed: ${code} ${reason.toString()}`
        );
      }
    });
  });
}

// =====================================
// CLEANUP
// =====================================

async function cleanup() {
  console.log("\nCleaning up test...");

  if (originalFind) {
    BallEvent.find = originalFind;
  }

  if (originalFindOne) {
    BallEvent.findOne = originalFindOne;
  }

  if (originalMatchFindOne) {
    Match.findOne = originalMatchFindOne;
  }

  if (socket) {
    if (socket.readyState === WebSocket.OPEN) {
      socket.close();
    } else if (
      socket.readyState === WebSocket.CONNECTING
    ) {
      socket.terminate();
    }
  }

  if (server && server.listening) {
    await new Promise(resolve => {
      server.close(resolve);
    });
  }

  if (mongoose.connection.readyState !== 0) {
    await Match.deleteMany({
      matchId: MATCH_ID
    });

    await BallEvent.deleteMany({
      matchId: MATCH_ID
    });

    await User.deleteMany({
      email: TEST_EMAIL
    });

    await Match.collection.deleteOne({
      matchId: MATCH_ID
    });

    await mongoose.disconnect();
  }

  console.log("Test cleanup completed.");
}

// =====================================
// START
// =====================================

runTest()
  .catch(error => {
    console.error(
      "\nLIVE DURING REPLAY TEST: FAILED"
    );

    console.error(
      error.stack || error.message
    );

    process.exitCode = 1;
  })
  .finally(cleanup);

