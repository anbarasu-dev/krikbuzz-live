
const WebSocket = require("ws");

const BASE_URL = "ws://localhost:5051/ws";
const MATCH_ID = "demo";
const TOKEN = process.env.WS_TEST_TOKEN;

const DISCONNECT_TIME = 10000;
const REQUIRED_LIVE_BALLS = 3;
const TEST_TIMEOUT = 90000;

if (!TOKEN) {
  console.error("WS_TEST_TOKEN is missing.");
  process.exit(1);
}

let ws;
let phase = "first";
let finished = false;

let lastSequence = 0;
let beforeDisconnect = [];
let replayedBalls = [];
let liveAfterReconnect = [];

let reconnectStarted = false;
let reconnectTimer;

const timeout = setTimeout(() => {
  finish("FAILED", "Test timed out.");
}, TEST_TIMEOUT);

function finish(status, reason = "") {
  if (finished) return;

  finished = true;
  clearTimeout(timeout);
  clearTimeout(reconnectTimer);

  const sorted = [...replayedBalls].sort((a, b) => a - b);
  const unique = new Set(replayedBalls);

  let gaps = 0;

  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] !== sorted[i - 1] + 1) {
      gaps++;
    }
  }

  const duplicates = replayedBalls.length - unique.size;

  console.log("\n========== RECONNECT TEST ==========");
  console.log("Last sequence before disconnect:", lastSequence);
  console.log("Balls before disconnect:", beforeDisconnect.length);
  console.log("Missed balls replayed:", replayedBalls.length);
  console.log("Duplicate replay events:", duplicates);
  console.log("Sequence gaps:", gaps);
  console.log("Live balls after reconnect:", liveAfterReconnect.length);
  console.log("====================================");

  if (reason) console.log("Reason:", reason);

  console.log("\nRESULT:", status);

  if (status !== "PASSED") {
    process.exitCode = 1;
  }

  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.close();
  }
}

function connect(since) {
  console.log(`\nConnecting with since=${since}...`);

  const url = `${BASE_URL}?matchId=${MATCH_ID}&since=${since}`;

  ws = new WebSocket(url);

  let replayCompleted = false;

  ws.on("open", () => {
    console.log("WebSocket connected.");

    ws.send(JSON.stringify({
      type: "authenticate",
      token: TOKEN
    }));
  });

  ws.on("message", (raw) => {
    if (finished) return;

    let message;

    try {
      message = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (message.type === "connected") {
      console.log("Authenticated successfully.");
      return;
    }

    if (message.type === "replay:complete") {
      replayCompleted = true;
      console.log("Replay completed.");

      if (phase === "second") {
        finish(
          replayedBalls.length > 0 ? "PASSED" : "INCONCLUSIVE",
          replayedBalls.length > 0
            ? ""
            : "No missed balls were replayed."
        );
      }

      return;
    }

    if (message.type === "error") {
      console.log("Server error:", message);
      return;
    }

    if (message.type === "ball") {
      const seq = Number(message.seq);

      if (!Number.isFinite(seq)) return;

      if (phase === "first") {
        if (seq > lastSequence) {
          lastSequence = seq;
          beforeDisconnect.push(seq);
        }

        if (
          replayCompleted &&
          beforeDisconnect.length >= REQUIRED_LIVE_BALLS &&
          !reconnectStarted
        ) {
          disconnectAndReconnect();
        }
      } else if (phase === "second") {
        if (message.replayed === true) {
          replayedBalls.push(seq);
        } else {
          liveAfterReconnect.push(seq);
        }
      }
    }
  });

  ws.on("close", (code, reason) => {
    console.log(
      `WebSocket closed. Code: ${code}, Reason: ${reason.toString()}`
    );
  });

  ws.on("error", (error) => {
    finish("FAILED", error.message);
  });
}

function disconnectAndReconnect() {
  if (reconnectStarted || finished) return;

  reconnectStarted = true;
  phase = "waiting";

  console.log("\nReceived 3 live balls.");
  console.log("Last received sequence:", lastSequence);
  console.log("Disconnecting deliberately...");

  ws.close(1000, "Reconnect test");

  reconnectTimer = setTimeout(() => {
    if (finished) return;

    console.log("\nWaiting period finished.");
    phase = "second";

    connect(lastSequence);
  }, DISCONNECT_TIME);
}

connect(0);


