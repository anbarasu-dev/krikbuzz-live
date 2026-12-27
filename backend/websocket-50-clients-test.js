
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

const MATCH_ID = "fifty-client-load-test";
const TEST_EMAIL = "fifty-client-test@example.com";

const CLIENT_COUNT = 50;
const BALL_COUNT = 10;
const DELIVERY_LIMIT_MS = 1000;
const TIMEOUT = 60000;

let server;
let clients = [];
let user;

const results = Array.from(
  { length: CLIENT_COUNT },
  () => ({
    authenticated: false,
    replayCompleted: false,
    received: new Set(),
    latencies: {},
    duplicateCount: 0,
    invalidCount: 0
  })
);

const broadcastTimes = {};

// =====================================
// SEED TEST DATA
// =====================================

async function seedTestData() {
  await Match.deleteMany({ matchId: MATCH_ID });
  await User.deleteMany({ email: TEST_EMAIL });

  user = await User.create({
    name: "50 Client Tester",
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

function connectClient(index, token, port) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(
      `ws://127.0.0.1:${port}/ws?matchId=${MATCH_ID}&since=0`
    );

    clients.push(socket);

    const clientResult = results[index];

    const timer = setTimeout(() => {
      reject(
        new Error(`Client ${index + 1} timed out.`)
      );
    }, TIMEOUT);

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
        clientResult.invalidCount++;
        return;
      }

      if (message.type === "connected") {
        clientResult.authenticated = true;
        return;
      }

      if (message.type === "replay:complete") {
        clientResult.replayCompleted = true;

        clearTimeout(timer);
        resolve();
        return;
      }

      if (message.type === "ball") {
        const seq = Number(message.seq);

        if (
          !Number.isSafeInteger(seq) ||
          seq < 1 ||
          seq > BALL_COUNT
        ) {
          clientResult.invalidCount++;
          return;
        }

        if (clientResult.received.has(seq)) {
          clientResult.duplicateCount++;
          return;
        }

        clientResult.received.add(seq);

        if (broadcastTimes[seq] === undefined) {
          clientResult.invalidCount++;
          return;
        }

        clientResult.latencies[seq] =
          Date.now() - broadcastTimes[seq];
      }

      if (
        message.type === "replay:gap" ||
        message.type === "replay:error"
      ) {
        clearTimeout(timer);

        reject(
          new Error(
            `Client ${index + 1}: ${message.type}`
          )
        );
      }
    });

    socket.on("error", error => {
      clearTimeout(timer);
      reject(error);
    });

    socket.on("close", (code, reason) => {
      if (!clientResult.replayCompleted) {
        clearTimeout(timer);

        reject(
          new Error(
            `Client ${index + 1} closed: ${code} ${reason.toString()}`
          )
        );
      }
    });
  });
}

// =====================================
// BROADCAST TEST BALLS
// =====================================

function sendTestBalls() {
  console.log("\nBroadcasting test balls...");

  for (let seq = 1; seq <= BALL_COUNT; seq++) {
    broadcastTimes[seq] = Date.now();

    broadcastBall(MATCH_ID, {
      seq,
      innings: 1,
      over: Math.floor((seq - 1) / 6),
      ball: ((seq - 1) % 6) + 1,
      runs: 1,
      commentary: `Load test ball ${seq}`
    });
  }

  console.log(`${BALL_COUNT} balls broadcast.`);
}

// =====================================
// WAIT FOR ALL BALLS
// =====================================

function waitForAllBalls() {
  return new Promise((resolve, reject) => {
    const started = Date.now();

    const interval = setInterval(() => {
      const allReceived = results.every(
        client => client.received.size === BALL_COUNT
      );

      if (allReceived) {
        clearInterval(interval);
        resolve();
        return;
      }

      if (Date.now() - started > TIMEOUT) {
        clearInterval(interval);
        reject(
          new Error("Not all clients received all balls.")
        );
      }
    }, 50);
  });
}

// =====================================
// VALIDATE RESULTS
// =====================================

function printResults() {
  const authenticatedCount = results.filter(
    client => client.authenticated
  ).length;

  const replayCount = results.filter(
    client => client.replayCompleted
  ).length;

  let missing = 0;
  let duplicates = 0;
  let invalidMessages = 0;
  let slowDeliveries = 0;
  let maximumLatency = 0;

  for (const client of results) {
    duplicates += client.duplicateCount;
    invalidMessages += client.invalidCount;

    for (let seq = 1; seq <= BALL_COUNT; seq++) {
      if (!client.received.has(seq)) {
        missing++;
        continue;
      }

      const latency = client.latencies[seq];

      if (latency === undefined) {
        invalidMessages++;
        continue;
      }

      if (latency > DELIVERY_LIMIT_MS) {
        slowDeliveries++;
      }

      if (latency > maximumLatency) {
        maximumLatency = latency;
      }
    }
  }

  const totalExpected = CLIENT_COUNT * BALL_COUNT;

  const totalReceived = results.reduce(
    (total, client) => total + client.received.size,
    0
  );

  const allAuthenticated =
    authenticatedCount === CLIENT_COUNT;

  const allReplayed =
    replayCount === CLIENT_COUNT;

  const passed =
    allAuthenticated &&
    allReplayed &&
    totalReceived === totalExpected &&
    missing === 0 &&
    duplicates === 0 &&
    invalidMessages === 0 &&
    slowDeliveries === 0;

  console.log("\n======= 50 CLIENT LOAD TEST =======");

  console.log("Clients expected:", CLIENT_COUNT);
  console.log("Clients authenticated:", authenticatedCount);
  console.log("Clients replay-ready:", replayCount);
  console.log("Balls broadcast:", BALL_COUNT);
  console.log("Expected deliveries:", totalExpected);
  console.log("Unique deliveries:", totalReceived);
  console.log("Missing deliveries:", missing);
  console.log("Duplicate deliveries:", duplicates);
  console.log("Invalid messages:", invalidMessages);
  console.log("Deliveries over 1 second:", slowDeliveries);
  console.log("Maximum delivery latency:", `${maximumLatency} ms`);

  console.log("===================================");

  console.log(
    "\n50 CLIENT LOAD TEST:",
    passed ? "PASSED" : "FAILED"
  );

  if (!passed) {
    process.exitCode = 1;
  }

  return passed;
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
  console.log(`\nConnecting ${CLIENT_COUNT} clients...`);

  const connections = [];

  for (let i = 0; i < CLIENT_COUNT; i++) {
    connections.push(
      connectClient(i, token, port)
    );
  }

  await Promise.all(connections);

  console.log(
    `All ${CLIENT_COUNT} clients authenticated and replay-ready.`
  );

  sendTestBalls();

  await waitForAllBalls();

  printResults();
}

// =====================================
// CLEANUP
// =====================================

async function cleanup() {
  console.log("\nCleaning up test...");

  for (const socket of clients) {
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
    console.error("\n50 CLIENT LOAD TEST: FAILED");
    console.error(error.stack || error.message);
    process.exitCode = 1;
  })
  .finally(cleanup);
