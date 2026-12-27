
require("dotenv").config();

const axios = require("axios");
const WebSocket = require("ws");

const API_URL = "http://127.0.0.1:5051";
const WS_URL = "ws://127.0.0.1:5051/ws";

const CLIENT_COUNT = 50;
const MATCH_ID = "demo";
const TEST_DURATION = 30000;
const AUTH_TIMEOUT = 15000;

const EMAIL = process.env.LOAD_TEST_EMAIL;
const PASSWORD = process.env.LOAD_TEST_PASSWORD;

if (!EMAIL || !PASSWORD) {
  console.error("Load test credentials missing in .env");
  process.exit(1);
}

async function startLoadTest() {
  const clients = [];
  const clientStates = [];
  const promises = [];

  let connected = 0;
  let failed = 0;
  let receivedBalls = 0;
  let replayCompleted = 0;
  let replayGaps = 0;
  let serverErrors = 0;

  const connectionTimes = [];

  try {
    console.log("========================================");
    console.log("       KRIKBUZZ WEBSOCKET LOAD TEST");
    console.log("========================================");

    // STEP 1: Login
    console.log("\nLogging in...");

    const loginResponse = await axios.post(
      `${API_URL}/api/auth/login`,
      {
        email: EMAIL,
        password: PASSWORD
      },
      {
        timeout: 10000
      }
    );

    const token = loginResponse.data.token;

    if (!token) {
      throw new Error("JWT token not found in login response");
    }

    console.log("Login successful.");

    console.log(
      `\nCreating ${CLIENT_COUNT} WebSocket clients...`
    );

    const startTime = Date.now();

    // STEP 2: Create clients
    for (let i = 0; i < CLIENT_COUNT; i++) {
      const clientId = i + 1;

      const promise = new Promise((resolve) => {
        let settled = false;

        const connectionStart = Date.now();

        const socket = new WebSocket(
          `${WS_URL}?matchId=${MATCH_ID}&since=0`
        );

        clients.push(socket);

        const state = {
          id: clientId,
          authenticated: false,
          replayComplete: false,
          balls: 0,
          replayGaps: 0,
          serverErrors: 0,
          closeCode: null,
          closeReason: ""
        };

        clientStates.push(state);

        // Finish authentication phase once
        const finish = (success) => {
          if (settled) return;

          settled = true;

          if (success) {
            connected++;

            connectionTimes.push(
              Date.now() - connectionStart
            );
          } else {
            failed++;
          }

          resolve();
        };

        // STEP 3: WebSocket open
        socket.on("open", () => {
          console.log(
            `Client ${clientId}: WebSocket opened`
          );

          // Correct authentication protocol
          socket.send(
            JSON.stringify({
              type: "authenticate",
              token: token
            })
          );
        });

        // STEP 4: Receive server messages
        socket.on("message", (data) => {
          try {
            const message = JSON.parse(data.toString());

            // Authentication
            if (message.type === "connected") {
              if (!state.authenticated) {
                state.authenticated = true;

                console.log(
                  `Client ${clientId}: Authenticated`
                );

                finish(true);
              }
            }

            // Ball event
            if (message.type === "ball") {
              receivedBalls++;
              state.balls++;
            }

            // Replay completed
            if (message.type === "replay:complete") {
              if (!state.replayComplete) {
                state.replayComplete = true;
                replayCompleted++;

                console.log(
                  `Client ${clientId}: Replay completed`,
                  JSON.stringify(message)
                );
              }
            }

            // Detailed replay gap information
            if (message.type === "replay:gap") {
              replayGaps++;
              state.replayGaps++;

              console.log(
                `\nClient ${clientId}: REPLAY GAP`
              );

              console.log(
                "Gap details:",
                JSON.stringify(message, null, 2)
              );
            }

            // Server errors
            if (message.type === "error") {
              serverErrors++;
              state.serverErrors++;

              console.log(
                `Client ${clientId}: SERVER ERROR`,
                JSON.stringify(message)
              );
            }

          } catch (error) {
            console.log(
              `Client ${clientId}: Invalid server message`
            );
          }
        });

        // Socket errors
        socket.on("error", (error) => {
          console.log(
            `Client ${clientId}: Socket error: ${error.message}`
          );

          finish(false);
        });

        // Socket close
        socket.on("close", (code, reason) => {
          state.closeCode = code;
          state.closeReason = reason.toString();

          if (!settled) {
            console.log(
              `Client ${clientId}: Closed before authentication. Code: ${code}, Reason: ${
                state.closeReason || "No reason"
              }`
            );

            finish(false);
          }
        });

        // Authentication timeout
        setTimeout(() => {
          if (!settled) {
            console.log(
              `Client ${clientId}: Authentication timeout`
            );

            finish(false);
            socket.terminate();
          }
        }, AUTH_TIMEOUT);
      });

      promises.push(promise);
    }

    console.log("\nAll clients launched.");

    // Wait for authentication
    await Promise.all(promises);

    console.log("\n========================================");
    console.log("          CONNECTION RESULTS");
    console.log("========================================");

    console.log(
      `Authenticated: ${connected}/${CLIENT_COUNT}`
    );

    console.log(
      `Failed: ${failed}/${CLIENT_COUNT}`
    );

    // STEP 5: Monitor live ball delivery
    console.log(
      `\nMonitoring live ball delivery for ${
        TEST_DURATION / 1000
      } seconds...`
    );

    await new Promise((resolve) => {
      setTimeout(resolve, TEST_DURATION);
    });

    // STEP 6: Calculate metrics
    const totalTime = Date.now() - startTime;

    connectionTimes.sort((a, b) => a - b);

    const averageConnectionTime =
      connectionTimes.length > 0
        ? connectionTimes.reduce((a, b) => a + b, 0) /
          connectionTimes.length
        : 0;

    const fastestConnection =
      connectionTimes.length > 0
        ? connectionTimes[0]
        : 0;

    const slowestConnection =
      connectionTimes.length > 0
        ? connectionTimes[connectionTimes.length - 1]
        : 0;

    const totalClientBalls = clientStates.reduce(
      (total, client) => total + client.balls,
      0
    );

    // STEP 7: Final report
    console.log("\n========================================");
    console.log("             LOAD TEST RESULTS");
    console.log("========================================");

    console.log("Expected clients:", CLIENT_COUNT);
    console.log("Connected clients:", connected);
    console.log("Failed clients:", failed);

    console.log(
      "Replay completed:",
      replayCompleted
    );

    console.log(
      "Replay gaps:",
      replayGaps
    );

    console.log(
      "Server errors:",
      serverErrors
    );

    console.log(
      "Total ball events received:",
      receivedBalls
    );

    console.log(
      "Total per-client ball events:",
      totalClientBalls
    );

    console.log(
      "Average connection time:",
      averageConnectionTime.toFixed(2),
      "ms"
    );

    console.log(
      "Fastest connection:",
      fastestConnection,
      "ms"
    );

    console.log(
      "Slowest connection:",
      slowestConnection,
      "ms"
    );

    console.log(
      "Total test time:",
      totalTime,
      "ms"
    );

    // STEP 8: Individual report
    console.log("\n========== PER CLIENT REPORT ==========");

    clientStates.forEach((client) => {
      console.log(
        `Client ${client.id} | ` +
        `Auth: ${client.authenticated ? "YES" : "NO"} | ` +
        `Replay: ${client.replayComplete ? "YES" : "NO"} | ` +
        `Balls: ${client.balls} | ` +
        `Gaps: ${client.replayGaps} | ` +
        `Errors: ${client.serverErrors} | ` +
        `Close: ${client.closeCode ?? "OPEN"}`
      );
    });

    // STEP 9: Final status
    console.log("\n========== FINAL STATUS ==========");

    if (connected === CLIENT_COUNT && failed === 0) {
      console.log("SUCCESS: All 50 clients authenticated.");
    } else {
      console.log("WARNING: Some clients failed.");
    }

    if (replayGaps === 0) {
      console.log("SUCCESS: No replay gaps reported.");
    } else {
      console.log(
        "WARNING: Replay gaps detected. Inspect gap details."
      );
    }

    if (replayCompleted === CLIENT_COUNT) {
      console.log("SUCCESS: All clients completed replay.");
    } else {
      console.log(
        `WARNING: Only ${replayCompleted}/${CLIENT_COUNT} completed replay.`
      );
    }

    console.log("====================================");

  } catch (error) {
    console.error(
      "\nLoad test failed:",
      error.response?.data || error.message
    );

  } finally {
    // STEP 10: Cleanup
    clients.forEach((socket) => {
      if (socket.readyState === WebSocket.OPEN) {
        socket.close(1000, "Load test completed");
      } else if (
        socket.readyState === WebSocket.CONNECTING
      ) {
        socket.terminate();
      }
    });

    console.log("\nAll load-test clients stopped.");
  }
}

startLoadTest();
