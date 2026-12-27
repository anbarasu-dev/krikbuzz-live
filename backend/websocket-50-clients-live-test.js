
require("dotenv").config();

const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const http = require("http");
const WebSocket = require("ws");

const Match = require("./models/Match");
const User = require("./models/User");

const {
  initializeWebSocket,
  broadcastBall
} = require("./websocket");

const TEST_DB =
  "mongodb://127.0.0.1:27017/krikbuzz_gap_test";

const MATCH_ID = "fifty-client-live-test";
const TEST_EMAIL = "fifty-client-live-test@example.com";

const CLIENT_COUNT = 50;
const BALL_COUNT = 10;
const DELIVERY_LIMIT_MS = 1000;
const TIMEOUT = 60000;

let server;
let sockets = [];
let user;

const broadcastTimes = {};

const results = Array.from(
  { length: CLIENT_COUNT },
  (_, index) => ({
    index,
    authenticated: false,
    replayCompleted: false,
    received: new Set(),
    latencies: {},
    duplicateCount: 0,
    invalidCount: 0
  })
);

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
  await User.deleteMany({ email: TEST_EMAIL });

  user = await User.create({
    name: "50 Client Live Tester",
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

  console.log("Test user and match created.");
}

// =====================================
// CONNECT ONE CLIENT
// =====================================

function connectClient(index, token) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(
      `ws://127.0.0.1:${server.address().port}/ws?matchId=${MATCH_ID}&since=0`
    );

    sockets.push(socket);

    const result = results[index];

    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(
          new Error(`Client ${index + 1} timed out.`)
        );
        socket.terminate();
      }
    }, TIMEOUT);

    function fail(error) {
      if (settled) return;

      settled = true;
      clearTimeout(timer);
      reject(error);
    }

    socket.on("open", () => {
      socket.send(JSON.stringify({
        type: "authenticate",
        token
      }));
    });

    socket.on("message", raw => {
      let message;

      try {
        message = JSON.parse(raw.toString());
      } catch {
        result.invalidCount++;
        return;
      }

      if (message.type === "connected") {
        result.authenticated = true;
        return;
      }

      if (message.type === "ball") {
        const seq = Number(message.seq);

        if (
          !Number.isSafeInteger(seq) ||
          seq < 1 ||
          seq > BALL_COUNT
        ) {
          result.invalidCount++;
          return;
        }

        if (result.received.has(seq)) {
          result.duplicateCount++;
          return;
        }

        if (!broadcastTimes[seq]) {
          result.invalidCount++;
          return;
        }

        result.received.add(seq);

        result.latencies[seq] =
          Date.now() - broadcastTimes[seq];

        return;
      }

      if (
        message.type === "replay:gap" ||
        message.type === "replay:error"
      ) {
        fail(
          new Error(
            `Client ${index + 1}: ${message.type}`
          )
        );
        return;
      }

      if (message.type === "replay:complete") {
        if (settled) return;

        result.replayCompleted = true;

        settled = true;
        clearTimeout(timer);

        resolve({
          socket,
          result
        });
      }
    });

    socket.on("error", error => {
      fail(error);
    });

    socket.on("close", (code, reason) => {
      if (!settled) {
        fail(
          new Error(
            `Client ${index + 1} closed: ${code} ${reason.toString()}`
          )
        );
      }
    });
  });
}

// =====================================
// CONNECT ALL CLIENTS
// =====================================

async function connectAllClients(token) {
  const connections = [];

  for (let i = 0; i < CLIENT_COUNT; i++) {
    connections.push(connectClient(i, token));
  }

  return Promise.all(connections);
}

// =====================================
// BROADCAST LIVE BALLS
// =====================================

async function broadcastLiveBalls() {
  console.log("\n===== BROADCAST LIVE BALLS =====");

  for (let seq = 1; seq <= BALL_COUNT; seq++) {
    broadcastTimes[seq] = Date.now();

    broadcastBall(MATCH_ID, {
      seq,
      innings: 1,
      over: Math.floor((seq - 1) / 6),
      ball: ((seq - 1) % 6) + 1,
      runs: 1,
      commentary: `50 client live test ball ${seq}`
    });

    console.log(`Broadcast ball ${seq}`);

    await delay(100);
  }
}

// =====================================
// WAIT FOR ALL DELIVERIES
// =====================================

async function waitForAllBalls() {
  const start = Date.now();

  while (Date.now() - start < TIMEOUT) {
    const allReceived = results.every(
      result => result.received.size === BALL_COUNT
    );

    if (allReceived) {
      return true;
    }

    await delay(100);
  }

  return false;
}

// =====================================
// PRINT RESULTS
// =====================================

function printResults(completed) {
  let authenticated = 0;
  let replayCompleted = 0;
  let totalReceived = 0;
  let duplicates = 0;
  let invalid = 0;
  let slowDeliveries = 0;
  let maxLatency = 0;
  let clientsPassed = 0;

  for (const result of results) {
    if (result.authenticated) authenticated++;

    if (result.replayCompleted) replayCompleted++;

    totalReceived += result.received.size;
    duplicates += result.duplicateCount;
    invalid += result.invalidCount;

    let clientPassed =
      result.authenticated &&
      result.replayCompleted &&
      result.received.size === BALL_COUNT &&
      result.duplicateCount === 0 &&
      result.invalidCount === 0;

    for (let seq = 1; seq <= BALL_COUNT; seq++) {
      if (!result.received.has(seq)) {
        clientPassed = false;
        continue;
      }

      const latency = result.latencies[seq];

      if (latency > maxLatency) {
        maxLatency = latency;
      }

      if (latency > DELIVERY_LIMIT_MS) {
        slowDeliveries++;
        clientPassed = false;
      }
    }

    if (clientPassed) {
      clientsPassed++;
    }
  }

  const expectedDeliveries =
    CLIENT_COUNT * BALL_COUNT;

  const passed =
    completed &&
    authenticated === CLIENT_COUNT &&
    replayCompleted === CLIENT_COUNT &&
    clientsPassed === CLIENT_COUNT &&
    totalReceived === expectedDeliveries &&
    duplicates === 0 &&
    invalid === 0 &&
    slowDeliveries === 0;

  console.log("\n===== 50 CLIENT LIVE RESULTS =====");

  console.log("Clients expected:", CLIENT_COUNT);
  console.log("Authenticated:", `${authenticated}/${CLIENT_COUNT}`);
  console.log("Replay ready:", `${replayCompleted}/${CLIENT_COUNT}`);
  console.log("Clients passed:", `${clientsPassed}/${CLIENT_COUNT}`);

  console.log("Live balls per client:", BALL_COUNT);
  console.log("Expected deliveries:", expectedDeliveries);
  console.log("Unique deliveries:", totalReceived);

  console.log("Duplicate deliveries:", duplicates);
  console.log("Invalid messages:", invalid);
  console.log("Deliveries over 1 second:", slowDeliveries);
  console.log("Maximum delivery latency:", `${maxLatency} ms`);

  console.log("==================================");

  console.log(
    "\n50 CLIENT LIVE TEST:",
    passed ? "PASSED" : "FAILED"
  );

  if (!passed) {
    process.exitCode = 1;
  }
}

// =====================================
// MAIN TEST
// =====================================

async function runTest() {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET missing in .env");
  }

  await mongoose.connect(TEST_DB);

  console.log("Connected to isolated database.");

  await seedTestData();

  const token = jwt.sign(
    {
      id: user._id.toString(),
      tokenVersion: user.tokenVersion
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "5m"
    }
  );

  server = http.createServer();

  initializeWebSocket(server);

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  console.log("Test WebSocket port:", server.address().port);

  console.log("\n===== CONNECT 50 CLIENTS =====");

  const connections = await connectAllClients(token);

  console.log("All 50 clients are authenticated and replay-ready.");

  await broadcastLiveBalls();

  console.log("\nWaiting for all 500 deliveries...");

  const completed = await waitForAllBalls();

  printResults(completed);

  await Promise.all(
    connections.map(({ socket }) => {
      return new Promise(resolve => {
        if (socket.readyState === WebSocket.CLOSED) {
          resolve();
          return;
        }

        socket.once("close", resolve);

        if (socket.readyState === WebSocket.OPEN) {
          socket.close();
        } else {
          socket.terminate();
        }
      });
    })
  );
}

// =====================================
// CLEANUP
// =====================================

async function cleanup() {
  console.log("\nCleaning up test...");

  for (const socket of sockets) {
    if (socket.readyState !== WebSocket.CLOSED) {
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

    await User.deleteMany({
      email: TEST_EMAIL
    });

    await Match.collection.deleteOne({
      matchId: MATCH_ID
    });

    await mongoose.disconnect();
  }

  console.log("Cleanup completed.");
}

// =====================================
// START
// =====================================

runTest()
  .catch(error => {
    console.error("\n50 CLIENT LIVE TEST: FAILED");
    console.error(error.stack || error.message);
    process.exitCode = 1;
  })
  .finally(cleanup);
