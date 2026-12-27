
const WebSocket = require("ws");

const CLIENT_COUNT = 50;
const TEST_DURATION = 20000;
const MATCH_ID = "demo";
const BASE_URL = "ws://localhost:5051/ws";

const token = process.env.WS_TEST_TOKEN;

if (!token) {
  console.error("Missing WS_TEST_TOKEN");
  process.exit(1);
}

const clients = [];
const stats = {
  connected: 0,
  authenticated: 0,
  replayCompleted: 0,
  replayGaps: 0,
  errors: 0,
  closed: 0,
  duplicates: 0,
  sequenceGaps: 0,
  ballsReceived: 0
};

const clientStates = [];
const ballDeliveries = new Map();

let testStarted = false;
let baselineSequence = 0;
let testStartTime = 0;

function recordBall(clientId, data) {
  if (!testStarted || data.seq <= baselineSequence) {
    return;
  }

  const state = clientStates[clientId];

  if (state.sequences.has(data.seq)) {
    stats.duplicates++;
    return;
  }

  if (
    state.lastSequence > 0 &&
    data.seq > state.lastSequence + 1
  ) {
    stats.sequenceGaps +=
      data.seq - state.lastSequence - 1;
  }

  state.lastSequence = Math.max(
    state.lastSequence,
    data.seq
  );

  state.sequences.add(data.seq);
  stats.ballsReceived++;

  const latency =
    typeof data.serverSentAt === "number"
      ? Date.now() - data.serverSentAt
      : null;

  if (!ballDeliveries.has(data.seq)) {
    ballDeliveries.set(data.seq, {
      clients: new Set(),
      latencies: [],
      missingTimestamp: 0
    });
  }

  const delivery = ballDeliveries.get(data.seq);

  delivery.clients.add(clientId);

  if (latency !== null && latency >= 0) {
    delivery.latencies.push(latency);
  } else {
    delivery.missingTimestamp++;
  }
}

function startClient(id, since) {
  const socket = new WebSocket(
    `${BASE_URL}?matchId=${MATCH_ID}&since=${since}`
  );

  clients.push(socket);

  clientStates[id] = {
    sequences: new Set(),
    lastSequence: 0,
    replayDone: false,
    authenticated: false
  };

  socket.on("open", () => {
    stats.connected++;

    socket.send(JSON.stringify({
      type: "authenticate",
      token
    }));
  });

  socket.on("message", (raw) => {
    try {
      const data = JSON.parse(raw.toString());

      if (data.type === "connected") {
        if (!clientStates[id].authenticated) {
          clientStates[id].authenticated = true;
          stats.authenticated++;
        }
      }

      if (data.type === "replay:complete") {
        if (!clientStates[id].replayDone) {
          clientStates[id].replayDone = true;
          stats.replayCompleted++;
        }
      }

      if (
        data.type === "replay:gap" ||
        data.type === "replay:history-truncated" ||
        data.type === "replay:error"
      ) {
        stats.replayGaps++;
      }

      if (data.type === "ball") {
        recordBall(id, data);
      }

    } catch (error) {
      stats.errors++;
    }
  });

  socket.on("error", () => {
    stats.errors++;
  });

  socket.on("close", () => {
    stats.closed++;
  });
}

async function getLatestSequence() {
  const response = await fetch(
    `http://localhost:5051/api/matches/${MATCH_ID}/balls?since=0`,
    {
      headers: {
        Authorization: `Bearer ${token}`
      }
    }
  );

  if (!response.ok) {
    throw new Error(
      `Unable to read ball history: HTTP ${response.status}`
    );
  }

  const result = await response.json();

  const events = Array.isArray(result)
    ? result
    : result.balls || result.events || [];

  return events.reduce(
    (latest, event) => Math.max(latest, Number(event.seq) || 0),
    0
  );
}

function finishTest() {
  const deliveries = [...ballDeliveries.values()];

  let allClientsReceived = 0;
  let withinOneSecond = 0;
  let maxLatency = 0;

  for (const delivery of deliveries) {
    if (delivery.clients.size === CLIENT_COUNT) {
      allClientsReceived++;
    }

    if (
      delivery.clients.size === CLIENT_COUNT &&
      delivery.latencies.length === CLIENT_COUNT &&
      delivery.latencies.every((latency) => latency <= 1000)
    ) {
      withinOneSecond++;
    }

    for (const latency of delivery.latencies) {
      maxLatency = Math.max(maxLatency, latency);
    }
  }

  console.log("\n========== WEBSOCKET LOAD TEST ==========");

  console.log("Target clients:", CLIENT_COUNT);
  console.log("Connected:", stats.connected);
  console.log("Authenticated:", stats.authenticated);
  console.log("Replay completed:", stats.replayCompleted);
  console.log("Replay gaps/errors:", stats.replayGaps);
  console.log("Ball events received:", stats.ballsReceived);
  console.log("Unique live ball sequences:", deliveries.length);
  console.log("Duplicate events:", stats.duplicates);
  console.log("Sequence gaps:", stats.sequenceGaps);
  console.log("Errors:", stats.errors);
  console.log("Closed:", stats.closed);

  console.log("-----------------------------------------");

  console.log(
    "Balls received by all 50 clients:",
    allClientsReceived
  );

  console.log(
    "Balls delivered to all 50 within 1 second:",
    withinOneSecond
  );

  console.log("Maximum observed latency (ms):", maxLatency);

  console.log(
    "Test duration (ms):",
    Date.now() - testStartTime
  );

  console.log("=========================================");

  clients.forEach((socket) => {
    if (
      socket.readyState === WebSocket.OPEN ||
      socket.readyState === WebSocket.CONNECTING
    ) {
      socket.close();
    }
  });

  process.exit(0);
}

async function main() {
  try {
    console.log("Reading latest ball sequence...");

    const since = await getLatestSequence();

    console.log("Starting sequence:", since);
    console.log(`Starting ${CLIENT_COUNT} WebSocket clients...`);

    for (let i = 0; i < CLIENT_COUNT; i++) {
      startClient(i, since);
    }

    const replayCheck = setInterval(async () => {
      const ready = clientStates.every(
        (client) =>
          client &&
          client.authenticated &&
          client.replayDone
      );

      if (!ready) return;

      clearInterval(replayCheck);

      try {
        baselineSequence = await getLatestSequence();

        clientStates.forEach((client) => {
          client.lastSequence = baselineSequence;
        });

        testStarted = true;
        testStartTime = Date.now();

        console.log(
          "All 50 clients authenticated and replay completed."
        );

        console.log(
          "Live test baseline sequence:",
          baselineSequence
        );

        console.log("Measuring live delivery for 20 seconds...");

        setTimeout(finishTest, TEST_DURATION);

      } catch (error) {
        console.error("Baseline error:", error.message);
        process.exit(1);
      }
    }, 250);

    setTimeout(() => {
      if (!testStarted) {
        console.error(
          "Not all 50 clients completed authentication and replay."
        );

        console.log("Connected:", stats.connected);
        console.log("Authenticated:", stats.authenticated);
        console.log("Replay completed:", stats.replayCompleted);
        console.log("Replay gaps:", stats.replayGaps);

        clients.forEach((socket) => socket.close());

        process.exit(1);
      }
    }, 30000);

  } catch (error) {
    console.error("Load test failed:", error.message);
    process.exit(1);
  }
}

main();

