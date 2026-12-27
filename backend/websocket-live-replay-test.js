
const WebSocket = require("ws");

const API_URL = "http://localhost:5051/api/matches/demo/balls";
const WS_URL = "ws://localhost:5051/ws?matchId=demo";

const TOKEN = process.env.WS_TEST_TOKEN;
const BACKLOG_SIZE = 6000;
const LIVE_BALL_TARGET = 3;
const TIMEOUT = 90000;

if (!TOKEN) {
  console.error("WS_TEST_TOKEN is missing.");
  process.exit(1);
}

async function getHistory() {
  const response = await fetch(`${API_URL}?since=0`, {
    headers: {
      Authorization: `Bearer ${TOKEN}`
    }
  });

  if (!response.ok) {
    throw new Error(`History API error: ${response.status}`);
  }

  const result = await response.json();

  return (result.balls || [])
    .filter(ball => Number.isSafeInteger(Number(ball.seq)))
    .sort((a, b) => Number(a.seq) - Number(b.seq));
}

async function runTest() {
  console.log("Fetching historical ball events...");

  const history = await getHistory();

  if (history.length < BACKLOG_SIZE) {
    throw new Error(
      `Need ${BACKLOG_SIZE} events. Found ${history.length}.`
    );
  }

  const selected = history.slice(-BACKLOG_SIZE);
  const expected = selected.map(ball => Number(ball.seq));

  const since = expected[0] - 1;

  for (let i = 1; i < expected.length; i++) {
    if (expected[i] !== expected[i - 1] + 1) {
      throw new Error("Historical sequence contains a gap.");
    }
  }

  console.log("Historical events:", expected.length);
  console.log("Starting sequence:", since);
  console.log("Expected first sequence:", expected[0]);
  console.log("Expected last sequence:", expected[expected.length - 1]);

  const ws = new WebSocket(`${WS_URL}&since=${since}`);

  const receivedReplay = [];
  const receivedLive = [];
  const allReceived = [];

  let authenticated = false;
  let replayCompleted = false;
  let liveDuringReplay = 0;
  let liveAfterReplay = 0;
  let replayLastSequence = null;
  let finished = false;

  let checkInterval = null;

  const timer = setTimeout(() => {
    finish(false, "Test timed out.");
  }, TIMEOUT);

  function finish(success, reason = "") {
    if (finished) return;

    finished = true;

    clearTimeout(timer);

    if (checkInterval) {
      clearInterval(checkInterval);
    }

    const replayUnique = new Set(receivedReplay);
    const liveUnique = new Set(receivedLive);
    const allUnique = new Set(allReceived);

    const replayDuplicates =
      receivedReplay.length - replayUnique.size;

    const liveDuplicates =
      receivedLive.length - liveUnique.size;

    const totalDuplicates =
      allReceived.length - allUnique.size;

    const historicalCorrect =
      receivedReplay.length >= BACKLOG_SIZE &&
      expected.every(
        (seq, index) => receivedReplay[index] === seq
      );

    let gaps = 0;

    for (let i = 1; i < allReceived.length; i++) {
      if (allReceived[i] !== allReceived[i - 1] + 1) {
        gaps++;
      }
    }

    const sequenceStartedCorrectly =
      allReceived.length > 0 &&
      allReceived[0] === since + 1;

    const liveDelivered =
      receivedLive.length >= LIVE_BALL_TARGET;

    const liveQueuedDuringReplay =
      liveDuringReplay > 0;

    const passed =
      success &&
      authenticated &&
      replayCompleted &&
      historicalCorrect &&
      sequenceStartedCorrectly &&
      liveDelivered &&
      liveQueuedDuringReplay &&
      replayDuplicates === 0 &&
      liveDuplicates === 0 &&
      totalDuplicates === 0 &&
      gaps === 0;

    console.log("\n======= LIVE DURING REPLAY RESULTS =======");

    console.log("Authenticated:", authenticated);
    console.log("Replay completed:", replayCompleted);

    console.log("Historical expected:", BACKLOG_SIZE);
    console.log("Historical received:", receivedReplay.length);
    console.log("Historical sequence correct:", historicalCorrect);

    console.log("Replay last sequence:", replayLastSequence);

    console.log("Live events received:", receivedLive.length);
    console.log("Live events during replay:", liveDuringReplay);
    console.log("Live events after replay:", liveAfterReplay);

    console.log("Replay duplicates:", replayDuplicates);
    console.log("Live duplicates:", liveDuplicates);
    console.log("Total duplicates:", totalDuplicates);

    console.log("Combined sequence gaps:", gaps);
    console.log("Sequence started correctly:", sequenceStartedCorrectly);

    console.log("=========================================");

    if (reason) {
      console.log("Reason:", reason);
    }

    console.log(
      "\nLIVE DURING REPLAY TEST:",
      passed ? "PASSED" : "FAILED"
    );

    if (!passed) {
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
      console.log("Authenticated.");
      return;
    }

    if (message.type === "ball") {
      const seq = Number(message.seq);

      if (!Number.isSafeInteger(seq)) return;

      allReceived.push(seq);

      if (message.replayed === true) {
        receivedReplay.push(seq);
      } else {
        receivedLive.push(seq);

        if (replayCompleted) {
          liveAfterReplay++;
        } else {
          liveDuringReplay++;
        }
      }

      return;
    }

    if (
      message.type === "replay:gap" ||
      message.type === "replay:error"
    ) {
      finish(false, `Server reported ${message.type}.`);
      return;
    }

    if (message.type === "replay:complete") {
      replayCompleted = true;
      replayLastSequence = Number(message.lastSequence);

      console.log("Replay completed.");
      console.log("Live events received during replay:", liveDuringReplay);
      console.log("Waiting for live events:", LIVE_BALL_TARGET);

      if (receivedLive.length >= LIVE_BALL_TARGET) {
        finish(true);
      }
    }
  });

  ws.on("error", error => {
    finish(false, error.message);
  });

  ws.on("close", () => {
    if (!finished) {
      finish(false, "WebSocket closed before test completed.");
    }
  });

  checkInterval = setInterval(() => {
    if (finished) return;

    if (
      replayCompleted &&
      receivedLive.length >= LIVE_BALL_TARGET
    ) {
      finish(true);
    }
  }, 100);
}

runTest().catch(error => {
  console.error("TEST ERROR:", error.message);
  process.exitCode = 1;
});

