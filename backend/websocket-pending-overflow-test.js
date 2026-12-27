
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

process.env.MONGO_URI =
  "mongodb://127.0.0.1:27017/krikbuzz_gap_test";

const MATCH_ID = "overflow-test";
const TEST_EMAIL = "overflow-test@example.com";

let server;
let socket;
let originalFindOne;

const receivedMessages = [];

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// =====================================
// SEED TEST DATA
// =====================================

async function seedTestData() {
  await Match.deleteMany({ matchId: MATCH_ID });
  await BallEvent.deleteMany({ matchId: MATCH_ID });
  await User.deleteMany({ email: TEST_EMAIL });

  const user = await User.create({
    name: "Overflow Tester",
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
    lastSequence: 0,
    createdAt: new Date(),
    updatedAt: new Date()
  });

  return user;
}

// =====================================
// DELAY REPLAY QUERY
// =====================================

function delayReplayQuery() {
  originalFindOne = BallEvent.findOne;

  BallEvent.findOne = function (...args) {
    const query = originalFindOne.apply(this, args);
    const originalLean = query.lean.bind(query);

    query.lean = function (...leanArgs) {
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          originalLean(...leanArgs).then(resolve, reject);
        }, 1500);
      });
    };

    return query;
  };
}

// =====================================
// RUN OVERFLOW TEST
// =====================================

async function runTest() {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET missing in .env");
  }

  await mongoose.connect(process.env.MONGO_URI);

  console.log("Connected to isolated database.");

  const user = await seedTestData();

  delayReplayQuery();

  const token = jwt.sign(
    {
      id: user._id.toString(),
      tokenVersion: user.tokenVersion
    },
    process.env.JWT_SECRET,
    { expiresIn: "2m" }
  );

  server = http.createServer();

  initializeWebSocket(server);

  await new Promise((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });

  const port = server.address().port;

  console.log("Test WebSocket port:", port);

  socket = new WebSocket(
    `ws://127.0.0.1:${port}/ws?matchId=${MATCH_ID}&since=0`
  );

  let broadcastStarted = false;
  let gapReceived = false;

  const gapPromise = new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("Timed out waiting for overflow gap."));
    }, 10000);

    socket.on("message", (raw) => {
      const message = JSON.parse(raw.toString());

      receivedMessages.push(message);

      console.log("Received:", message.type);

      if (
        message.type === "connected" &&
        !broadcastStarted
      ) {
        broadcastStarted = true;

        console.log("\nSending 1001 live ball events...");

        for (let i = 1; i <= 1001; i++) {
          broadcastBall(MATCH_ID, {
            seq: i,
            innings: 1,
            over: 0,
            ball: i,
            runs: 1,
            commentary: `Overflow test ball ${i}`
          });
        }

        console.log("1001 broadcast calls completed.");
      }

      if (message.type === "replay:gap" && !gapReceived) {
        gapReceived = true;
        clearTimeout(timer);
        resolve(message);
      }
    });

    socket.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });

    socket.on("close", (code, reason) => {
      if (!gapReceived) {
        clearTimeout(timer);
        reject(
          new Error(
            `Socket closed: ${code} ${reason.toString()}`
          )
        );
      }
    });
  });

  await new Promise((resolve, reject) => {
    socket.once("open", resolve);
    socket.once("error", reject);
  });

  socket.send(
    JSON.stringify({
      type: "authenticate",
      token
    })
  );

  const gap = await gapPromise;

  console.log("\nOverflow response:");
  console.log(JSON.stringify(gap, null, 2));

  if (
    gap.message !==
      "Too many pending events. Reconnect to resync." ||
    gap.availableSequence !== 1001 ||
    gap.expectedSequence !== null
  ) {
    throw new Error("Unexpected overflow response.");
  }

  // Allow the in-flight replay operation to finish.
  await delay(2000);

  const completedAfterGap = receivedMessages.some(
    (message) => message.type === "replay:complete"
  );

  console.log("\nOverflow notification: PASSED");
  console.log(
    "Replay completed after overflow:",
    completedAfterGap
  );

  if (completedAfterGap) {
    throw new Error(
      "Replay continued after overflow. " +
      "The in-flight replay should stop after replay:gap."
    );
  }

  console.log("\n=================================");
  console.log("PENDING OVERFLOW TEST: PASSED");
  console.log("=================================");
}

// =====================================
// CLEANUP
// =====================================

async function cleanup() {
  if (originalFindOne) {
    BallEvent.findOne = originalFindOne;
  }

  if (socket) {
    socket.terminate();
  }

  if (server && server.listening) {
    await new Promise((resolve) => {
      server.close(resolve);
    });
  }

  if (mongoose.connection.readyState !== 0) {
    await Match.deleteMany({ matchId: MATCH_ID });
    await BallEvent.deleteMany({ matchId: MATCH_ID });
    await User.deleteMany({ email: TEST_EMAIL });

    await Match.collection.deleteOne({
      matchId: MATCH_ID
    });

    await mongoose.disconnect();
  }
}

runTest()
  .catch((error) => {
    console.error("\nPENDING OVERFLOW TEST: FAILED");
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(cleanup);
