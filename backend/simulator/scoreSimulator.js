
const { randomUUID } = require("crypto");

const Match = require("../models/Match");
const Prediction = require("../models/Prediction");
const User = require("../models/User");
const BallEvent = require("../models/BallEvent");

const {
  broadcastBall,
  broadcastAICommentary,
  broadcastNotification
} = require("../websocket");

const {
  generateBallCommentary
} = require("../services/aiCommentaryService");

let simulatorTimer = null;
let restartTimer = null;
let updating = false;

const MATCH_ID = "demo";
const BALL_INTERVAL = 3000;

const bowlingOrder = [
  "J. Bumrah",
  "Mohammed Siraj",
  "Ravindra Jadeja",
  "Hardik Pandya",
  "Kuldeep Yadav"
];

const MI_BATTING = [
  "Rohit Sharma",
  "Ishan Kishan",
  "Suryakumar Yadav",
  "Tilak Varma",
  "Hardik Pandya",
  "Tim David",
  "D. Brevis",
  "Naman Dhir",
  "Deepak Chahar",
  "Trent Boult",
  "J. Bumrah"
];

const RCB_BATTING = [
  "Virat Kohli",
  "Phil Salt",
  "Rajat Patidar",
  "Liam Livingstone",
  "Jitesh Sharma",
  "Tim David",
  "Krunal Pandya",
  "Bhuvneshwar Kumar",
  "Josh Hazlewood",
  "Yash Dayal",
  "Mohammed Siraj"
];

function createBatsmen(order) {
  return [
    { name: order[0], runs: 0, balls: 0, striker: true },
    { name: order[1], runs: 0, balls: 0, striker: false }
  ];
}

function createBowlers() {
  return bowlingOrder.map(name => ({
    name,
    runs: 0,
    wickets: 0,
    balls: 0
  }));
}

function getRunBucket(runs) {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

// =====================================
// CHECK WHETHER AI COMMENTARY IS NEEDED
// =====================================

function shouldGenerateAICommentary({
  wicket,
  batsmanRuns,
  overCompleted,
  inningsEndsAfterBall,
  newScore
}) {
  if (wicket) return true;

  if (batsmanRuns === 4 || batsmanRuns === 6) {
    return true;
  }

  if (overCompleted) return true;

  if (
    newScore > 0 &&
    newScore % 50 < 7 &&
    newScore >= 50
  ) {
    const previousMilestone = Math.floor((newScore - 1) / 50);
    const currentMilestone = Math.floor(newScore / 50);

    if (currentMilestone > previousMilestone) {
      return true;
    }
  }

  if (inningsEndsAfterBall) return true;

  return false;
}

// =====================================
// GENERATE AND SAVE AI COMMENTARY
// =====================================

async function generateAndSaveAICommentary(ballData) {
  try {
    const aiCommentary = await generateBallCommentary(ballData);

    if (
      !aiCommentary ||
      !String(aiCommentary).trim()
    ) {
      return;
    }

    const cleanCommentary = String(aiCommentary).trim();

    // Save commentary to the exact ball event.
    // matchInstanceId prevents updating an older match.
    const ballSaveResult = await BallEvent.updateOne(
      {
        matchId: MATCH_ID,
        matchInstanceId: ballData.matchInstanceId,
        seq: ballData.seq
      },
      {
        $set: {
          aiCommentary: cleanCommentary
        }
      }
    );

    if (ballSaveResult.matchedCount === 0) {
      console.warn(
        "AI Commentary: matching ball event not found.",
        {
          matchId: MATCH_ID,
          matchInstanceId: ballData.matchInstanceId,
          seq: ballData.seq
        }
      );

      return;
    }

    // Update the matching ball in the live match.
    await Match.collection.updateOne(
      {
        matchId: MATCH_ID,
        matchInstanceId: ballData.matchInstanceId,
        "recentBalls.seq": ballData.seq
      },
      {
        $set: {
          "recentBalls.$.aiCommentary": cleanCommentary
        }
      }
    );

    // Broadcast only after the BallEvent save succeeds.
    broadcastAICommentary(MATCH_ID, {
      seq: ballData.seq,
      innings: ballData.innings,
      overBall: ballData.overBall,
      matchInstanceId: ballData.matchInstanceId,
      commentary: cleanCommentary
    });

    console.log(
      `AI Commentary Saved | ${ballData.overBall} | ${cleanCommentary}`
    );

  } catch (error) {
    console.error(
      "AI Commentary Save Error:",
      error.message
    );
  }
}

// =====================================
// SETTLE OVER PREDICTIONS
// =====================================

async function settleOverPredictions(
  matchId,
  matchInstanceId,
  innings,
  overNumber,
  actualRuns
) {
  try {
    const actualBucket = getRunBucket(actualRuns);

    const predictions = await Prediction.find({
      matchId,
      matchInstanceId,
      predictionType: "over_runs",
      innings,
      over: overNumber,
      status: "pending"
    }).select("_id user bucket");

    let exactCount = 0;
    let partialCount = 0;

    for (const item of predictions) {
      let points = 0;
      let status = "incorrect";

      if (item.bucket === actualBucket) {
        points = 10;
        status = "correct";
      } else {
        const buckets = ["0-5", "6-10", "11+"];

        const predictedIndex = buckets.indexOf(item.bucket);
        const actualIndex = buckets.indexOf(actualBucket);

        if (Math.abs(predictedIndex - actualIndex) === 1) {
          points = 3;
          status = "partial";
        }
      }

      const settled = await Prediction.findOneAndUpdate(
        {
          _id: item._id,
          matchId,
          matchInstanceId,
          status: "pending"
        },
        {
          $set: {
            actualRuns,
            actualBucket,
            status,
            pointsEarned: points
          }
        },
        { new: true }
      );

      if (!settled) continue;

      if (status === "correct") exactCount++;
      else if (status === "partial") partialCount++;

      if (points > 0) {
        await User.updateOne(
          { _id: item.user },
          { $inc: { points } }
        );
      }
    }

    console.log(
      `Over ${overNumber} settled | Runs: ${actualRuns} | ` +
      `Bucket: ${actualBucket} | Exact: ${exactCount} | ` +
      `Partial: ${partialCount}`
    );

  } catch (error) {
    console.error("Over prediction settlement error:", error.message);
  }
}

// =====================================
// SETTLE MATCH-WINNER PREDICTIONS
// =====================================

async function settlePredictions(matchId, matchInstanceId, winner) {
  try {
    const predictions = await Prediction.find({
      matchId,
      matchInstanceId,
      predictionType: "match_winner",
      status: "pending"
    }).select("_id user predictedWinner");

    let correctCount = 0;

    for (const item of predictions) {
      const correct = item.predictedWinner === winner;
      const points = correct ? 10 : 0;

      const settled = await Prediction.findOneAndUpdate(
        {
          _id: item._id,
          matchId,
          matchInstanceId,
          status: "pending"
        },
        {
          $set: {
            actualWinner: winner,
            status: correct ? "correct" : "incorrect",
            pointsEarned: points
          }
        },
        { new: true }
      );

      if (!settled) continue;

      if (correct) {
        await User.updateOne(
          { _id: item.user },
          { $inc: { points } }
        );
        correctCount++;
      }
    }

    console.log(
      `Match predictions settled. Instance: ${matchInstanceId} | ` +
      `Correct: ${correctCount}`
    );

  } catch (error) {
    console.error("Match prediction settlement error:", error.message);
  }
}

// =====================================
// PREDICTION WINDOW
// =====================================

function getPredictionWindow(innings, over) {
  if (over < 1 || over > 20) {
    return {
      predictionsOpen: false,
      predictionInnings: null,
      predictionOver: null
    };
  }

  return {
    predictionsOpen: true,
    predictionInnings: innings,
    predictionOver: over
  };
}

// =====================================
// RESTART MATCH
// =====================================

async function restartMatch() {
  try {
    const match = await Match.collection.findOne({
      matchId: MATCH_ID
    });

    if (!match) {
      console.error("Demo match not found.");
      return;
    }

    const bowlers = createBowlers();
    const nextSequence = match.lastSequence || 0;
    const matchInstanceId = randomUUID();

    const result = await Match.collection.updateOne(
      { matchId: MATCH_ID },
      {
        $set: {
          matchInstanceId,
          score: 0,
          wickets: 0,
          legalBalls: 0,
          overs: 0,
          currentRunRate: 0,
          innings: 1,
          currentInnings: 1,
          firstInningsScore: null,
          firstInningsWickets: null,
          target: null,
          battingTeam: "Mumbai Indians",
          bowlingTeam: "Royal Challengers",
          winner: null,
          status: "live",
          simulationRunning: true,
          ...getPredictionWindow(1, 1),
          matchWinnerPredictionsOpen: true,
          matchWinnerPredictionClosesAt: new Date(Date.now() + 60000),
          predictionClosesAt: null,
          lastSequence: nextSequence,
          recentBalls: [],
          overHistory: [],
          partnership: 0,
          extrasTotal: 0,
          dismissedBatsmen: [],
          battingOrder: MI_BATTING,
          batsmen: createBatsmen(MI_BATTING),
          bowlers,
          bowler: bowlers[0]
        }
      }
    );

    if (result.matchedCount === 0) {
      console.error("Unable to initialize demo match.");
      return;
    }

    console.log("--------------------------------");
    console.log("NEW DEMO MATCH STARTED!");
    console.log("Match instance:", matchInstanceId);
    console.log("Mumbai Indians batting first");
    console.log("Royal Challengers bowling first");
    console.log("First over predictions OPEN");
    console.log("First ball in 3 seconds");
    console.log("Score: 0/0");
    console.log("--------------------------------");

  } catch (error) {
    console.error("Match restart error:", error.message);
  }
}

// =====================================
// START SECOND INNINGS
// =====================================

async function startSecondInnings(
  firstScore,
  firstWickets,
  sequence,
  matchInstanceId
) {
  const bowlers = createBowlers();

  const result = await Match.collection.updateOne(
    {
      matchId: MATCH_ID,
      matchInstanceId,
      status: "live",
      currentInnings: 1
    },
    {
      $set: {
        firstInningsScore: firstScore,
        firstInningsWickets: firstWickets,
        ...getPredictionWindow(2, 1),
        innings: 2,
        currentInnings: 2,
        score: 0,
        wickets: 0,
        legalBalls: 0,
        overs: 0,
        currentRunRate: 0,
        target: firstScore + 1,
        battingTeam: "Royal Challengers",
        bowlingTeam: "Mumbai Indians",
        battingOrder: RCB_BATTING,
        batsmen: createBatsmen(RCB_BATTING),
        dismissedBatsmen: [],
        bowlers,
        bowler: bowlers[0],
        partnership: 0,
        extrasTotal: 0,
        lastSequence: sequence,
        recentBalls: [],
        overHistory: []
      }
    }
  );

  if (result.modifiedCount > 0) {
    console.log("--------------------------------");
    console.log("FIRST INNINGS COMPLETED!");
    console.log("MI Score:", `${firstScore}/${firstWickets}`);
    console.log("SECOND INNINGS STARTED!");
    console.log("RCB Target:", firstScore + 1);
    console.log("Second innings over 1 predictions OPEN");
    console.log("--------------------------------");

    broadcastNotification(MATCH_ID, {
      type: "innings_break",
      title: "INNINGS BREAK",
      message:
        `Mumbai Indians finished at ${firstScore}/${firstWickets}. ` +
        `Royal Challengers need ${firstScore + 1} runs to win.`,
      innings: 1
    });
  }
}

// =====================================
// SETTLE INCOMPLETE OVER
// =====================================

async function settleIncompleteOver(match) {
  const legalBalls = match.legalBalls || 0;

  if (legalBalls === 0 || legalBalls % 6 === 0) return;

  const overNumber = Math.floor(legalBalls / 6) + 1;

  const currentOver = (match.overHistory || []).find(
    item => item.overNumber === overNumber
  );

  if (!currentOver || currentOver.completed) return;

  currentOver.completed = true;

  await Match.collection.updateOne(
    {
      matchId: MATCH_ID,
      matchInstanceId: match.matchInstanceId
    },
    {
      $set: { overHistory: match.overHistory }
    }
  );

  await settleOverPredictions(
    MATCH_ID,
    match.matchInstanceId,
    match.currentInnings,
    overNumber,
    currentOver.runs || 0
  );
}

// =====================================
// FINISH MATCH
// =====================================

async function finishMatch(match) {
  const firstScore = match.firstInningsScore || 0;
  const secondScore = match.score || 0;

  let winner;

  if (secondScore > firstScore) {
    winner = "Royal Challengers";
  } else if (secondScore < firstScore) {
    winner = "Mumbai Indians";
  } else {
    winner = "Tie";
  }

  const result = await Match.collection.updateOne(
    {
      matchId: MATCH_ID,
      matchInstanceId: match.matchInstanceId,
      status: "live",
      currentInnings: 2
    },
    {
      $set: {
        status: "completed",
        simulationRunning: false,
        predictionsOpen: false,
        predictionInnings: null,
        predictionOver: null,
        matchWinnerPredictionsOpen: false,
        matchWinnerPredictionClosesAt: null,
        predictionClosesAt: null,
        winner
      }
    }
  );

  if (result.modifiedCount === 0) return;

  console.log("--------------------------------");
  console.log("MATCH COMPLETED!");
  console.log("MI:", firstScore);
  console.log("RCB:", secondScore);
  console.log("WINNER:", winner);
  console.log("--------------------------------");

  broadcastNotification(MATCH_ID, {
    type: "match_result",
    title: "MATCH COMPLETED",
    message:
      winner === "Tie"
        ? "The match ended in a tie!"
        : `${winner} won the match!`,
    innings: 2
  });

  await settlePredictions(
    MATCH_ID,
    match.matchInstanceId,
    winner
  );

  scheduleNextMatch();
}

// =====================================
// UPDATE LIVE SCORE
// =====================================

async function updateScore() {
  if (updating) return;

  updating = true;

  try {
    const match = await Match.collection.findOne({
      matchId: MATCH_ID
    });

    if (!match || match.status !== "live") return;

    const batsmen = match.batsmen || [];
    const battingOrder = match.battingOrder || [];
    const dismissedBatsmen = match.dismissedBatsmen || [];

    const legalBalls = match.legalBalls || 0;
    const totalScore = match.score || 0;
    const wickets = match.wickets || 0;
    const innings = match.currentInnings || 1;
    const target = match.target;

    const inningsCompleted =
      legalBalls >= 120 ||
      wickets >= 10 ||
      (
        innings === 2 &&
        target != null &&
        totalScore >= target
      );

    if (inningsCompleted) {
      await settleIncompleteOver(match);

      if (innings === 1) {
        await startSecondInnings(
          totalScore,
          wickets,
          match.lastSequence || 0,
          match.matchInstanceId
        );
      } else {
        await finishMatch(match);
      }

      return;
    }

    if (batsmen.length !== 2) {
      console.log("Waiting for two batsmen...");
      return;
    }

    const strikerIndex = batsmen.findIndex(
      player => player.striker === true
    );

    const currentStrikerIndex =
      strikerIndex === -1 ? 0 : strikerIndex;

    const striker = batsmen[currentStrikerIndex];

    const bowlers =
      match.bowlers && match.bowlers.length
        ? match.bowlers
        : createBowlers();

    const currentBowlerIndex =
      Math.floor(legalBalls / 6) % bowlers.length;

    const bowler = bowlers[currentBowlerIndex];

    const sequence = (match.lastSequence || 0) + 1;

    const overNumber = Math.floor(legalBalls / 6) + 1;
    const ballNumber = (legalBalls % 6) + 1;

    let runs = 0;
    let batsmanRuns = 0;
    let extras = "";
    let wicket = false;
    let wicketType = "";
    let commentary = "";
    let isLegalBall = true;

    const random = Math.random();

    if (random < 0.07) {
      wicket = true;
      wicketType = Math.random() < 0.5 ? "bowled" : "caught";

      striker.balls = (striker.balls || 0) + 1;

      bowler.wickets = (bowler.wickets || 0) + 1;
      bowler.balls = (bowler.balls || 0) + 1;

      dismissedBatsmen.push(striker.name);

      commentary = `WICKET! ${striker.name} is ${wicketType}.`;

      batsmen.splice(currentStrikerIndex, 1);

      const nextBatter = battingOrder.find(
        name =>
          !dismissedBatsmen.includes(name) &&
          !batsmen.some(player => player.name === name)
      );

      if (nextBatter) {
        batsmen.push({
          name: nextBatter,
          runs: 0,
          balls: 0,
          striker: true
        });

        commentary += ` ${nextBatter} comes to the crease.`;
      }

    } else if (random < 0.11) {
      runs = 1;
      extras = "WD";
      isLegalBall = false;
      commentary = "Wide ball! One extra run.";

    } else if (random < 0.15) {
      extras = "NB";
      isLegalBall = false;

      const options = [0, 1, 2, 4, 6];

      batsmanRuns = options[
        Math.floor(Math.random() * options.length)
      ];

      runs = batsmanRuns + 1;

      striker.runs = (striker.runs || 0) + batsmanRuns;

      commentary =
        `NO BALL! ${striker.name} scores ${batsmanRuns} run(s) off the bat.`;

    } else {
      const options = [0, 1, 1, 2, 3, 4, 6];

      batsmanRuns = options[
        Math.floor(Math.random() * options.length)
      ];

      runs = batsmanRuns;

      striker.runs = (striker.runs || 0) + batsmanRuns;
      striker.balls = (striker.balls || 0) + 1;

      bowler.balls = (bowler.balls || 0) + 1;

      if (runs === 0) {
        commentary = `${striker.name} plays a dot ball.`;
      } else if (runs === 1) {
        commentary = `${striker.name} takes a single.`;
      } else if (runs === 2) {
        commentary = `${striker.name} takes two runs.`;
      } else if (runs === 3) {
        commentary = `${striker.name} runs three.`;
      } else if (runs === 4) {
        commentary = `FOUR! ${striker.name} hits a boundary.`;
      } else {
        commentary = `SIX! ${striker.name} hits it over the boundary.`;
      }
    }

    const newScore = totalScore + runs;
    const newWickets = wickets + (wicket ? 1 : 0);

    const newLegalBalls =
      legalBalls + (isLegalBall ? 1 : 0);

    bowler.runs = (bowler.runs || 0) + runs;

    const extrasTotal =
      (match.extrasTotal || 0) +
      (extras ? runs - batsmanRuns : 0);

    if (
      !wicket &&
      runs % 2 !== 0 &&
      batsmen.length === 2
    ) {
      batsmen.forEach(player => {
        player.striker = !player.striker;
      });
    }

    const overCompleted =
      isLegalBall &&
      newLegalBalls > 0 &&
      newLegalBalls % 6 === 0;

    if (overCompleted && batsmen.length === 2) {
      batsmen.forEach(player => {
        player.striker = !player.striker;
      });
    }

    const overs =
      Math.floor(newLegalBalls / 6) +
      (newLegalBalls % 6) / 10;

    const currentRunRate =
      newLegalBalls === 0
        ? 0
        : Number(
            (newScore / (newLegalBalls / 6)).toFixed(2)
          );

    const ball = {
      seq: sequence,
      over: overNumber,
      ball: ballNumber,
      overBall: `${overNumber}.${ballNumber}`,
      label: wicket ? "W" : extras || String(runs),
      runs,
      batsmanRuns,
      wicket,
      wicketType,
      extras,
      batsman: striker.name,
      bowler: bowler.name,
      commentary
    };

    const recentBalls = [
      ball,
      ...(match.recentBalls || [])
    ].slice(0, 12);

    const overHistory = match.overHistory || [];

    let currentOver = overHistory.find(
      item => item.overNumber === overNumber
    );

    if (!currentOver) {
      currentOver = {
        overNumber,
        runs: 0,
        wickets: 0,
        balls: [],
        completed: false,
        bowler: bowler.name
      };

      overHistory.push(currentOver);
    }

    currentOver.runs += runs;
    currentOver.wickets += wicket ? 1 : 0;
    currentOver.balls.push(ball);

    if (overCompleted) {
      currentOver.completed = true;
    }

    const inningsEndsAfterBall =
      newLegalBalls >= 120 ||
      newWickets >= 10 ||
      (
        innings === 2 &&
        target != null &&
        newScore >= target
      );

    const nextWindow = inningsEndsAfterBall
      ? {
          predictionsOpen: false,
          predictionInnings: null,
          predictionOver: null
        }
      : getPredictionWindow(innings, overNumber + 1);

    const matchWinnerOpen =
      match.matchWinnerPredictionsOpen === true &&
      match.matchWinnerPredictionClosesAt &&
      new Date() < new Date(match.matchWinnerPredictionClosesAt);

    const updateResult = await Match.collection.updateOne(
      {
        matchId: MATCH_ID,
        matchInstanceId: match.matchInstanceId,
        status: "live",
        currentInnings: innings,
        lastSequence: match.lastSequence || 0
      },
      {
        $set: {
          score: newScore,
          wickets: newWickets,
          legalBalls: newLegalBalls,
          overs,
          currentRunRate,
          lastSequence: sequence,
          recentBalls,
          overHistory,
          batsmen,
          bowler,
          bowlers,
          dismissedBatsmen,
          extrasTotal,
          partnership: wicket
            ? 0
            : (match.partnership || 0) + runs,
          simulationRunning: true,
          ...nextWindow,
          matchWinnerPredictionsOpen: !!matchWinnerOpen,
          matchWinnerPredictionClosesAt:
            matchWinnerOpen
              ? match.matchWinnerPredictionClosesAt
              : null,
          predictionClosesAt: null
        }
      }
    );

    if (updateResult.modifiedCount === 0) return;

    const ballEvent = {
      matchId: MATCH_ID,
      matchInstanceId: match.matchInstanceId,
      ...ball,
      score: newScore,
      wickets: newWickets,
      overs,
      innings,
      battingTeam: match.battingTeam,
      target,
      overRuns: currentOver.runs,
      overWickets: currentOver.wickets
    };

    try {
      await BallEvent.create(ballEvent);
    } catch (eventError) {
      console.error("Ball event save error:", eventError.message);
    }

    // Broadcast the original ball immediately.
    broadcastBall(MATCH_ID, ballEvent);

    // Generate AI commentary only for important events.
    // AI generation runs in the background and never blocks scoring.
    const shouldGenerateAI = shouldGenerateAICommentary({
      wicket,
      batsmanRuns,
      overCompleted,
      inningsEndsAfterBall,
      newScore
    });

    if (shouldGenerateAI) {
      void generateAndSaveAICommentary(ballEvent);
    }

    if (overCompleted || inningsEndsAfterBall) {
      currentOver.completed = true;

      await settleOverPredictions(
        MATCH_ID,
        match.matchInstanceId,
        innings,
        overNumber,
        currentOver.runs
      );
    }

    if (wicket) {
      broadcastNotification(MATCH_ID, {
        type: "wicket",
        title: "WICKET!",
        message: commentary,
        seq: sequence,
        innings
      });

    } else if (batsmanRuns === 4) {
      broadcastNotification(MATCH_ID, {
        type: "four",
        title: "FOUR!",
        message: `${striker.name} hits a boundary!`,
        seq: sequence,
        innings
      });

    } else if (batsmanRuns === 6) {
      broadcastNotification(MATCH_ID, {
        type: "six",
        title: "SIX!",
        message: `${striker.name} hits it over the boundary!`,
        seq: sequence,
        innings
      });
    }

    console.log(
      `${match.battingTeam} | ${ball.overBall} | ` +
      `${commentary} | Score: ${newScore}/${newWickets} (${overs})`
    );

    if (overNumber < 20 && !inningsEndsAfterBall && ballNumber === 1) {
      console.log(
        `Over ${overNumber + 1} predictions OPEN. ` +
        `Current over: ${overNumber}`
      );
    }

  } catch (error) {
    console.error("Score Simulator Error:", error.message);
  } finally {
    updating = false;
  }
}

// =====================================
// SCHEDULE NEXT MATCH
// =====================================

function scheduleNextMatch() {
  if (restartTimer) return;

  console.log("Next match starts in 8 seconds...");

  restartTimer = setTimeout(async () => {
    restartTimer = null;
    await restartMatch();
  }, 8000);
}

// =====================================
// START SIMULATOR
// =====================================

async function startSimulator() {
  if (simulatorTimer) return;

  console.log("Cricket Score Simulator Started");

  try {
    let match = await Match.collection.findOne({
      matchId: MATCH_ID
    });

    if (!match) {
      console.log("Demo match not found. Creating demo match...");

      await Match.create({
        matchId: MATCH_ID,
        team1: {
          name: "Mumbai Indians",
          shortName: "MI"
        },
        team2: {
          name: "Royal Challengers",
          shortName: "RCB"
        },
        format: "T20",
        status: "live",
        currentInnings: 1
      });

      match = await Match.collection.findOne({
        matchId: MATCH_ID
      });

      console.log("Demo match created successfully.");
    }

    if (match.status === "completed") {
      console.log(
        "Previous match completed. Scheduling new match..."
      );

      scheduleNextMatch();

    } else if (match.status === "live") {
      console.log(
        "Existing live match found. Starting fresh match..."
      );

      await restartMatch();
    }

  } catch (error) {
    console.error("Startup match check error:", error.message);
    return;
  }

  simulatorTimer = setInterval(updateScore, BALL_INTERVAL);
}

// =====================================
// STOP SIMULATOR
// =====================================

function stopSimulator() {
  if (simulatorTimer) {
    clearInterval(simulatorTimer);
    simulatorTimer = null;
  }

  if (restartTimer) {
    clearTimeout(restartTimer);
    restartTimer = null;
  }
}

module.exports = {
  startSimulator,
  stopSimulator
};
