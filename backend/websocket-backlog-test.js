
const WebSocket = require("ws");

const API_URL = "http://localhost:5051/api/matches/demo/balls";
const WS_URL = "ws://localhost:5051/ws?matchId=demo";

const TOKEN = process.env.WS_TEST_TOKEN;
const TARGET_BALLS = 600;
const TIMEOUT = 60000;

if (!TOKEN) {
  console.error("WS_TEST_TOKEN is missing.");
  process.exit(1);
}

async function getBallHistory() {
  console.log("Fetching stored ball history...");

  const response = await fetch(`${API_URL}?since=0`, {
    headers: {
      Authorization: `Bearer ${TOKEN}`
    }
  });

  if (!response.ok) {
    throw new Error(`History API returned HTTP ${response.status}`);
  }

  const result = await response.json();

  const balls = (result.balls || [])
    .filter(ball => Number.isSafeInteger(Number(ball.seq)))
    .sort((a, b) => Number(a.seq) - Number(b.seq));

  if (balls.length < TARGET_BALLS) {
    throw new Error(
      `Need ${TARGET_BALLS} stored balls. Found ${balls.length}.`
    );
  }

  const selected = balls.slice(-TARGET_BALLS);

  for (let i = 1; i < selected.length; i++) {
    if (
      Number(selected[i].seq) !==
      Number(selected[i - 1].seq) + 1
    ) {
      throw new Error(
        `Sequence gap between ${selected[i - 1].seq} and ${selected[i].seq}.`
      );
    }
  }

  return selected;
}

async function runTest() {
  const expectedBalls = await getBallHistory();

  const firstSequence = Number(expectedBalls[0].seq);
  const lastSequence = Number(
    expectedBalls[expectedBalls.length - 1].seq
  );

  const since = firstSequence - 1;

  console.log("\n========== BACKLOG TEST ==========");
  console.log("Target replay events:", TARGET_BALLS);
  console.log("Starting sequence:", since);
  console.log("Expected last sequence:", lastSequence);
  console.log("==================================");

  const ws = new WebSocket(
    `${WS_URL}&since=${since}`
  );

  const received = [];
  let authenticated = false;
  let replayCompleted = false;
  let finished = false;

  const timer = setTimeout(() => {
    finish(false, "Test timed out.");
  }, TIMEOUT);

  function finish(success, reason = "") {
    if (finished) return;

    finished = true;
    clearTimeout(timer);

    const unique = new Set(received);
    const duplicates = received.length - unique.size;

    let gaps = 0;

    for (let i = 1; i < received.length; i++) {
      if (received[i] !== received[i - 1] + 1) {
        gaps++;
      }
    }

    const expectedCorrect =
      received.length === TARGET_BALLS &&
      received.every(
        (seq, index) =>
          seq === Number(expectedBalls[index].seq)
      );

    console.log("\n========== BACKLOG RESULTS ==========");
    console.log("Authenticated:", authenticated);
    console.log("Replay completed:", replayCompleted);
    console.log("Expected events:", TARGET_BALLS);
    console.log("Received events:", received.length);
    console.log("Unique events:", unique.size);
    console.log("Duplicate events:", duplicates);
    console.log("Sequence gaps:", gaps);
    console.log("Correct sequence:", expectedCorrect);
    console.log("=====================================");

    if (reason) console.log("Reason:", reason);

    if (
      success &&
      expectedCorrect &&
      duplicates === 0 &&
      gaps === 0
    ) {
      console.log("\n600-BALL BACKLOG TEST: PASSED");
    } else {
      console.log("\n600-BALL BACKLOG TEST: FAILED");
      process.exitCode = 1;
    }

    if (ws.readyState === WebSocket.OPEN) {
      ws.close();
    }
  }

  ws.on("open", () => {
    console.log("\nWebSocket connected.");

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

    if (message.type === "ball") {
      if (message.replayed !== true) return;

      const seq = Number(message.seq);

      if (Number.isSafeInteger(seq)) {
        received.push(seq);
      }

      return;
    }

    if (message.type === "replay:gap") {
      finish(false, "Server reported a replay gap.");
      return;
    }

    if (message.type === "replay:error") {
      finish(false, message.message || "Replay error.");
      return;
    }

    if (message.type === "replay:complete") {
      replayCompleted = true;

      console.log("Replay completed.");
      console.log("Server last sequence:", message.lastSequence);

      finish(
        Number(message.lastSequence) === lastSequence,
        "Replay completion received."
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
  console.error("\nBACKLOG TEST ERROR:", error.message);
  process.exitCode = 1;
});
