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

const MATCH_ID = "reconnect-replay-test";
const MATCH_INSTANCE_ID = "reconnect-instance-1";
const TEST_EMAIL = "reconnect-test@example.com";

const INITIAL_EVENTS = 10;
const MISSED_EVENTS = 3;
const TIMEOUT = 30000;

let server;
let sockets = [];

async function seedTestData() {
  await Match.deleteMany({ matchId: MATCH_ID });
  await BallEvent.deleteMany({ matchId: MATCH_ID });
  await User.deleteMany({ email: TEST_EMAIL });

  const user = await User.create({
    name: "Reconnect Tester",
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

  for (let i = 1; i <= INITIAL_EVENTS; i++) {
    events.push({
      matchId: MATCH_ID,
      matchInstanceId: MATCH_INSTANCE_ID,
      seq: i,
      innings: 1,
      over: Math.floor((i - 1) / 6),
      ball: ((i - 1) % 6) + 1,
      runs: 1,
      commentary: `Initial ball ${i}`,
      createdAt: new Date(),
      updatedAt: new Date()
    });
  }

  await BallEvent.insertMany(events);

  return user;
}

// =====================================
// CONNECT AND RECEIVE REPLAY
// =====================================

function connectAndReplay(token, since) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(
      `ws://127.0.0.1:${server.address().port}/ws?matchId=${MATCH_ID}&since=${since}`
    );

    sockets.push(socket);

    const received = [];

    let authenticated = false;
    let completed = false;

    const timer = setTimeout(() => {
      reject(
        new Error(`Replay timed out for since=${since}`)
      );
    }, TIMEOUT);

    function cleanupTimer() {
      clearTimeout(timer);
    }

    socket.on("open", () => {
      console.log(`WebSocket connected (since=${since}).`);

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
        return;
      }

      if (message.type === "connected") {
        authenticated = true;
        console.log("Authenticated.");
        return;
      }

      if (message.type === "ball") {
        received.push({
          seq: Number(message.seq),
          replayed: message.replayed === true
        });

        return;
      }

      if (
        message.type === "replay:gap" ||
        message.type === "replay:error"
      ) {
        cleanupTimer();

        reject(
          new Error(`Server reported ${message.type}`)
        );

        return;
      }

      if (message.type === "replay:complete") {
        completed = true;
        cleanupTimer();

        console.log(
          `Replay completed. Last sequence: ${message.lastSequence}`
        );

        resolve({
          socket,
          authenticated,
          completed,
          received,
          lastSequence: message.lastSequence
        });
      }
    });

    socket.on("error", error => {
      cleanupTimer();
      reject(error);
    });

    socket.on("close", (code, reason) => {
      if (!completed) {
        cleanupTimer();

        reject(
          new Error(
            `Socket closed before replay completed: ${code} ${reason.toString()}`
          )
        );
      }
    });
  });
}

// =====================================
// DISCONNECT CLIENT
// =====================================

function disconnectSocket(socket) {
  return new Promise(resolve => {
    if (
      !socket ||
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
}

// =====================================
// ADD EVENTS WHILE DISCONNECTED
// =====================================

async function addMissedEvents() {
  const events = [];

  for (
    let i = INITIAL_EVENTS + 1;
    i <= INITIAL_EVENTS + MISSED_EVENTS;
    i++
  ) {
    events.push({
      matchId: MATCH_ID,
      matchInstanceId: MATCH_INSTANCE_ID,
      seq: i,
      innings: 1,
      over: Math.floor((i - 1) / 6),
      ball: ((i - 1) % 6) + 1,
      runs: 1,
      commentary: `Missed while disconnected ${i}`,
      createdAt: new Date(),
      updatedAt: new Date()
    });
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

  console.log(
    `${MISSED_EVENTS} events added while client was disconnected.`
  );
}

// =====================================
// VALIDATE SEQUENCE
// =====================================

function isCorrectSequence(events, start, count) {
  if (events.length !== count) {
    return false;
  }

  return events.every(
    (event, index) =>
      event.seq === start + index &&
      event.replayed === true
  );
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

  const user = await seedTestData();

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

  console.log(
    "Test WebSocket port:",
    server.address().port
  );

  // FIRST CONNECTION
  console.log("\n===== FIRST CONNECTION =====");

  const first = await connectAndReplay(token, 0);

  const firstCorrect =
    first.authenticated &&
    first.completed &&
    isCorrectSequence(
      first.received,
      1,
      INITIAL_EVENTS
    );

  console.log(
    "Initial replay received:",
    first.received.length
  );

  console.log(
    "Initial sequence correct:",
    firstCorrect
  );

  if (!firstCorrect) {
    throw new Error("Initial replay validation failed.");
  }

  // DISCONNECT
  console.log("\n===== DISCONNECT =====");

  await disconnectSocket(first.socket);

  console.log("Client disconnected.");

  // NEW BALLS WHILE DISCONNECTED
  console.log("\n===== ADD MISSED EVENTS =====");

  await addMissedEvents();

  // RECONNECT FROM LAST RECEIVED SEQUENCE
  console.log("\n===== RECONNECT =====");

  const reconnect = await connectAndReplay(
    token,
    INITIAL_EVENTS
  );

  const reconnectCorrect =
    reconnect.authenticated &&
    reconnect.completed &&
    isCorrectSequence(
      reconnect.received,
      INITIAL_EVENTS + 1,
      MISSED_EVENTS
    );

  console.log(
    "Reconnected events expected:",
    MISSED_EVENTS
  );

  console.log(
    "Reconnected events received:",
    reconnect.received.length
  );

  console.log(
    "Reconnected sequence:",
    reconnect.received.map(event => event.seq)
  );

  console.log(
    "Reconnect sequence correct:",
    reconnectCorrect
  );

  const allSequences = [
    ...first.received.map(event => event.seq),
    ...reconnect.received.map(event => event.seq)
  ];

  const duplicates =
    allSequences.length -
    new Set(allSequences).size;

  let gaps = 0;

  for (let i = 1; i < allSequences.length; i++) {
    if (
      allSequences[i] !== allSequences[i - 1] + 1
    ) {
      gaps++;
    }
  }

  const passed =
    firstCorrect &&
    reconnectCorrect &&
    allSequences.length ===
      INITIAL_EVENTS + MISSED_EVENTS &&
    duplicates === 0 &&
    gaps === 0;

  console.log("\n======= RECONNECT REPLAY RESULTS =======");

  console.log("Initial replay:", firstCorrect);
  console.log("Reconnect replay:", reconnectCorrect);
  console.log("Total events:", allSequences.length);
  console.log("Duplicates:", duplicates);
  console.log("Sequence gaps:", gaps);

  console.log("========================================");

  console.log(
    "\nWEBSOCKET RECONNECT TEST:",
    passed ? "PASSED" : "FAILED"
  );

  if (!passed) {
    process.exitCode = 1;
  }

  await disconnectSocket(reconnect.socket);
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
    console.error("\nWEBSOCKET RECONNECT TEST: FAILED");
    console.error(error.stack || error.message);
    process.exitCode = 1;
  })
  .finally(cleanup);