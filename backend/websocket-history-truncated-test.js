
const WebSocket = require("ws");

const WS_URL = "ws://localhost:5051/ws?matchId=demo";
const TOKEN = process.env.WS_TEST_TOKEN;
const TIMEOUT = 30000;

if (!TOKEN) {
  console.error("WS_TEST_TOKEN is missing.");
  process.exit(1);
}

async function runTest() {
  const ws = new WebSocket(`${WS_URL}&since=0`);

  let authenticated = false;
  let truncatedReceived = false;
  let replayCompleted = false;
  let finished = false;
  let replayedBalls = 0;

  const timer = setTimeout(() => {
    finish(false, "Test timed out.");
  }, TIMEOUT);

  function finish(success, reason = "") {
    if (finished) return;

    finished = true;
    clearTimeout(timer);

    console.log("\n====== HISTORY TRUNCATED RESULTS ======");
    console.log("Authenticated:", authenticated);
    console.log("History truncated notification:", truncatedReceived);
    console.log("Available replayed balls:", replayedBalls);
    console.log("Replay completed:", replayCompleted);
    console.log("=======================================");

    if (reason) console.log("Reason:", reason);

    if (success) {
      console.log("\nHISTORY-TRUNCATED TEST: PASSED");
    } else {
      console.log("\nHISTORY-TRUNCATED TEST: FAILED");
      process.exitCode = 1;
    }

    if (ws.readyState === WebSocket.OPEN) {
      ws.close();
    }
  }

  ws.on("open", () => {
    console.log("WebSocket connected.");

    ws.send(JSON.stringify({
      type: "authenticate",
      token: TOKEN
    }));
  });

  ws.on("message", raw => {
    if (finished) return;

    let message;

    try {
      message = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (message.type === "connected") {
      authenticated = true;
      console.log("Authenticated successfully.");
      return;
    }

    if (message.type === "replay:history-truncated") {
      truncatedReceived = true;

      console.log("\nHistory truncated notification received:");
      console.log("Missing from:", message.missingFrom);
      console.log("Missing to:", message.missingTo);
      console.log("Available sequence:", message.availableSequence);
      console.log("Latest sequence:", message.latestSequence);
      return;
    }

    if (message.type === "ball" && message.replayed === true) {
      replayedBalls++;
      return;
    }

    if (message.type === "replay:gap") {
      finish(false, "Unexpected replay gap.");
      return;
    }

    if (message.type === "replay:error") {
      finish(false, message.message || "Replay error.");
      return;
    }

    if (message.type === "replay:complete") {
      replayCompleted = true;

      console.log("\nReplay completed.");
      console.log("Last sequence:", message.lastSequence);

      finish(
        authenticated &&
        truncatedReceived &&
        replayCompleted &&
        replayedBalls > 0
      );
    }
  });

  ws.on("error", error => {
    finish(false, error.message);
  });

  ws.on("close", (code, reason) => {
    console.log(
      `WebSocket closed: ${code} ${reason.toString()}`
    );
  });
}

runTest().catch(error => {
  console.error("TEST ERROR:", error.message);
  process.exitCode = 1;
});
