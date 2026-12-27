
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

const TEST_DB =
  "mongodb://127.0.0.1:27017/krikbuzz_gap_test";

const MATCH_ID = "fifty-client-reconnect-test";
const MATCH_INSTANCE_ID = "fifty-reconnect-instance";
const TEST_EMAIL = "fifty-reconnect-test@example.com";

const CLIENT_COUNT = 50;
const INITIAL_EVENTS = 10;
const MISSED_EVENTS = 3;
const TIMEOUT = 60000;

let server;
let sockets = [];
let user;

function createEvent(seq) {
  return {
    matchId: MATCH_ID,
    matchInstanceId: MATCH_INSTANCE_ID,
    seq,
    innings: 1,
    over: Math.floor((seq - 1) / 6),
    ball: ((seq - 1) % 6) + 1,
    runs: 1,
    commentary: `Reconnect load test ball ${seq}`,
    createdAt: new Date(),
    updatedAt: new Date()
  };
}

// =====================================
// SEED TEST DATA
// =====================================

async function seedTestData() {
  await Match.deleteMany({ matchId: MATCH_ID });
  await BallEvent.deleteMany({ matchId: MATCH_ID });
  await User.deleteMany({ email: TEST_EMAIL });

  user = await User.create({
    name: "50 Client Reconnect Tester",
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
    lastSequence: INITIAL_EVENTS,
    createdAt: new Date(),
    updatedAt: new Date()
  });

  const events = [];

  for (let seq = 1; seq <= INITIAL_EVENTS; seq++) {
    events.push(createEvent(seq));
  }

  await BallEvent.insertMany(events);

  console.log("Test user, match and initial events created.");
}

// =====================================
// CONNECT ONE CLIENT
// =====================================

function connectClient(index, token, since) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(
      `ws://127.0.0.1:${server.address().port}/ws?matchId=${MATCH_ID}&since=${since}`
    );

    sockets.push(socket);

    const result = {
      index,
      authenticated: false,
      completed: false,
      received: [],
      duplicates: 0,
      invalid: 0
    };

    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(
          new Error(`Client ${index + 1} timed out (since=${since}).`)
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
        result.invalid++;
        return;
      }

      if (message.type === "connected") {
        result.authenticated = true;
        return;
      }

      if (message.type === "ball") {
        const seq = Number(message.seq);

        if (!Number.isSafeInteger(seq)) {
          result.invalid++;
          return;
        }

        if (result.received.includes(seq)) {
          result.duplicates++;
          return;
        }

        result.received.push(seq);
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

        result.completed = true;
        settled = true;
        clearTimeout(timer);

        resolve({
          socket,
          result,
          lastSequence: message.lastSequence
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

async function connectAllClients(token, since) {
  const connections = [];

  for (let i = 0; i < CLIENT_COUNT; i++) {
    connections.push(
      connectClient(i, token, since)
    );
  }

  return Promise.all(connections);
}

// =====================================
// DISCONNECT ALL CLIENTS
// =====================================

async function disconnectAllClients(connections) {
  await Promise.all(
    connections.map(({ socket }) => {
      return new Promise(resolve => {
        if (
          socket.readyState === WebSocket.CLOSED
        ) {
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
// ADD MISSED EVENTS
// =====================================

async function addMissedEvents() {
  const events = [];

  for (
    let seq = INITIAL_EVENTS + 1;
    seq <= INITIAL_EVENTS + MISSED_EVENTS;
    seq++
  ) {
    events.push(createEvent(seq));
  }

  await BallEvent.insertMany(events);

  await Match.collection.updateOne(
    { matchId: MATCH_ID },
    {
      $set: {
        lastSequence: INITIAL_EVENTS + MISSED_EVENTS,
        updatedAt: new Date()
      }
    }
  );

  console.log(`${MISSED_EVENTS} missed events added.`);
}

// =====================================
// VALIDATE CLIENT RESULTS
// =====================================

function validateClient(connection, start, count) {
  const result = connection.result;

  if (!result.authenticated || !result.completed) {
    return false;
  }

  if (result.duplicates !== 0 || result.invalid !== 0) {
    return false;
  }

  if (result.received.length !== count) {
    return false;
  }

  return result.received.every(
    (seq, index) => seq === start + index
  );
}

// =====================================
// PRINT RESULTS
// =====================================

function printResults(initial, reconnect) {
  const initialPassed = initial.filter(
    connection =>
      validateClient(connection, 1, INITIAL_EVENTS)
  ).length;

  const reconnectPassed = reconnect.filter(
    connection =>
      validateClient(
        connection,
        INITIAL_EVENTS + 1,
        MISSED_EVENTS
      )
  ).length;

  const initialDuplicates = initial.reduce(
    (sum, connection) =>
      sum + connection.result.duplicates,
    0
  );

  const reconnectDuplicates = reconnect.reduce(
    (sum, connection) =>
      sum + connection.result.duplicates,
    0
  );

  const initialInvalid = initial.reduce(
    (sum, connection) =>
      sum + connection.result.invalid,
    0
  );

  const reconnectInvalid = reconnect.reduce(
    (sum, connection) =>
      sum + connection.result.invalid,
    0
  );

  const totalExpected =
    CLIENT_COUNT * (INITIAL_EVENTS + MISSED_EVENTS);

  const totalReceived =
    initial.reduce(
      (sum, connection) =>
        sum + connection.result.received.length,
      0
    ) +
    reconnect.reduce(
      (sum, connection) =>
        sum + connection.result.received.length,
      0
    );

  const duplicates =
    initialDuplicates + reconnectDuplicates;

  const invalid =
    initialInvalid + reconnectInvalid;

  const passed =
    initialPassed === CLIENT_COUNT &&
    reconnectPassed === CLIENT_COUNT &&
    duplicates === 0 &&
    invalid === 0 &&
    totalReceived === totalExpected;

  console.log("\n===== 50 CLIENT RECONNECT RESULTS =====");

  console.log("Clients expected:", CLIENT_COUNT);
  console.log("Initial replay passed:", `${initialPassed}/${CLIENT_COUNT}`);
  console.log("Reconnect replay passed:", `${reconnectPassed}/${CLIENT_COUNT}`);
  console.log("Initial balls per client:", INITIAL_EVENTS);
  console.log("Missed balls per client:", MISSED_EVENTS);
  console.log("Expected total deliveries:", totalExpected);
  console.log("Actual unique deliveries:", totalReceived);
  console.log("Duplicate deliveries:", duplicates);
  console.log("Invalid messages:", invalid);

  console.log("=======================================");

  console.log(
    "\n50 CLIENT RECONNECT TEST:",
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

  // FIRST CONNECTION
  console.log("\n===== CONNECT 50 CLIENTS =====");

  const initial = await connectAllClients(token, 0);

  console.log("All 50 clients completed initial replay.");

  // DISCONNECT
  console.log("\n===== DISCONNECT 50 CLIENTS =====");

  await disconnectAllClients(initial);

  console.log("All 50 clients disconnected.");

  // ADD MISSED EVENTS
  console.log("\n===== ADD MISSED EVENTS =====");

  await addMissedEvents();

  // RECONNECT
  console.log("\n===== RECONNECT 50 CLIENTS =====");

  const reconnect = await connectAllClients(
    token,
    INITIAL_EVENTS
  );

  console.log("All 50 clients completed reconnect replay.");

  printResults(initial, reconnect);

  await disconnectAllClients(reconnect);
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

  console.log("Cleanup completed.");
}

// =====================================
// START
// =====================================

runTest()
  .catch(error => {
    console.error("\n50 CLIENT RECONNECT TEST: FAILED");
    console.error(error.stack || error.message);
    process.exitCode = 1;
  })
  .finally(cleanup);
