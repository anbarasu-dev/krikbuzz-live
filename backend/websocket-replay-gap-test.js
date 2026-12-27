
require("dotenv").config();

const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const http = require("http");
const WebSocket = require("ws");

const Match = require("./models/Match");
const BallEvent = require("./models/BallEvent");
const User = require("./models/User");

const {
  initializeWebSocket
} = require("./websocket");

// =====================================
// ISOLATED TEST CONFIGURATION
// =====================================

process.env.MONGO_URI =
  "mongodb://127.0.0.1:27017/krikbuzz_gap_test";

const MATCH_ID = "gap-test";
const TEST_EMAIL = "replay-gap-test@example.com";
const INSTANCE_ID = "gap-test-instance";

let server;
let socket;

function waitForGap(ws, timeout = 10000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("Timed out waiting for replay:gap"));
    }, timeout);

    ws.on("message", (raw) => {
      const message = JSON.parse(raw.toString());

      console.log("Received:", message.type);

      if (message.type === "replay:gap") {
        clearTimeout(timer);
        resolve(message);
      }

      if (message.type === "replay:error") {
        clearTimeout(timer);
        reject(new Error(message.message));
      }
    });

    ws.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });

    ws.on("close", (code, reason) => {
      clearTimeout(timer);
      reject(
        new Error(
          `WebSocket closed: ${code} ${reason.toString()}`
        )
      );
    });
  });
}

// =====================================
// SEED ISOLATED TEST DATA
// =====================================

async function seedTestData() {
  await Match.deleteMany({ matchId: MATCH_ID });
  await BallEvent.deleteMany({ matchId: MATCH_ID });
  await User.deleteMany({ email: TEST_EMAIL });

  const user = await User.create({
    name: "Replay Gap Tester",
    email: TEST_EMAIL,
    password: "temporary-test-password",
    role: "user",
    tokenVersion: 0
  });

  // Insert directly because lastSequence is not in Match schema.
  await Match.collection.insertOne({
    matchId: MATCH_ID,
    team1: {
      name: "Test Team A",
      shortName: "TMA",
      score: 10,
      wickets: 0,
      overs: 0.1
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
    lastSequence: 3,
    createdAt: new Date(),
    updatedAt: new Date()
  });

  await BallEvent.create([
    {
      matchId: MATCH_ID,
      matchInstanceId: INSTANCE_ID,
      seq: 1,
      innings: 1,
      over: 0,
      ball: 1,
      runs: 1,
      score: 1,
      wickets: 0,
      commentary: "Test ball 1"
    },
    {
      matchId: MATCH_ID,
      matchInstanceId: INSTANCE_ID,
      seq: 3,
      innings: 1,
      over: 0,
      ball: 3,
      runs: 2,
      score: 3,
      wickets: 0,
      commentary: "Test ball 3"
    }
  ]);

  return user;
}

// =====================================
// RUN REPLAY GAP TEST
// =====================================

async function runTest() {
  if (!process.env.JWT_SECRET) {
    throw new Error(
      "JWT_SECRET missing. Check your backend .env file."
    );
  }

  await mongoose.connect(process.env.MONGO_URI);

  console.log("Connected to isolated database.");

  const user = await seedTestData();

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

  const gapPromise = waitForGap(socket);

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

  console.log("\nReplay gap response:");
  console.log(JSON.stringify(gap, null, 2));

  if (
    gap.expectedSequence !== 2 ||
    gap.availableSequence !== 3 ||
    gap.latestSequence !== 3
  ) {
    throw new Error("Unexpected replay gap response.");
  }

  console.log("\n=================================");
  console.log("REPLAY-GAP TEST: PASSED");
  console.log("=================================");
}

// =====================================
// CLEANUP
// =====================================

async function cleanup() {
  if (socket) {
    socket.terminate();
  }

  if (server && server.listening) {
    await new Promise((resolve) => {
      server.close(resolve);
    });
  }

  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

runTest()
  .catch((error) => {
    console.error("\nREPLAY-GAP TEST: FAILED");
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await cleanup();
  });
