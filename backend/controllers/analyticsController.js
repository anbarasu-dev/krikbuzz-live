const BallEvent = require("../models/BallEvent");

const getMatchAnalytics = async (req, res) => {
  try {
    const matchId = req.params.matchId;

    if (!matchId || matchId.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Invalid match ID"
      });
    }

    const events = await BallEvent.find({ matchId })
      .sort({ innings: 1, seq: 1 })
      .limit(20000)
      .lean();

    if (events.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No ball events found for this match"
      });
    }

    const inningsData = {};

    events.forEach(event => {
      const innings = event.innings || 1;

      if (!inningsData[innings]) {
        inningsData[innings] = {
          innings,
          battingTeam: event.battingTeam || "Unknown",
          totalRuns: 0,
          totalWickets: 0,
          totalBalls: 0,
          runsPerOver: {},
          wicketTimeline: [],
          runRateProgression: [],
          batsmen: {},
          bowlers: {}
        };
      }

      const data = inningsData[innings];

      const runs = Number(event.runs) || 0;
      const batsmanRuns = Number(event.batsmanRuns) || 0;
      const wicket = event.wicket === true;
      const over = Number(event.over) || 0;
      const ball = Number(event.ball) || 0;

      data.totalRuns += runs;

      if (wicket) {
        data.totalWickets++;

        data.wicketTimeline.push({
          seq: event.seq,
          over: event.overBall || event.overs || over,
          score: event.score,
          wickets: event.wickets,
          batsman: event.batsman || "Unknown",
          wicketType: event.wicketType || "Unknown",
          commentary: event.commentary || ""
        });
      }

      data.totalBalls++;

      // Runs per over
      const overKey = String(over);

      if (!data.runsPerOver[overKey]) {
        data.runsPerOver[overKey] = {
          over,
          runs: 0,
          wickets: 0,
          balls: 0
        };
      }

      data.runsPerOver[overKey].runs += runs;
      data.runsPerOver[overKey].balls++;

      if (wicket) {
        data.runsPerOver[overKey].wickets++;
      }

      // Run rate progression
      if (
        Number.isFinite(Number(event.score)) &&
        Number.isFinite(Number(event.overs))
      ) {
        data.runRateProgression.push({
          seq: event.seq,
          over: Number(event.overs),
          score: Number(event.score),
          wickets: Number(event.wickets) || 0
        });
      }

      // Batsman statistics
      const batsman = event.batsman || "Unknown";

      if (!data.batsmen[batsman]) {
        data.batsmen[batsman] = {
          name: batsman,
          runs: 0,
          deliveries: 0,
          fours: 0,
          sixes: 0
        };
      }

      data.batsmen[batsman].runs += batsmanRuns;
      data.batsmen[batsman].deliveries++;

      if (batsmanRuns === 4) {
        data.batsmen[batsman].fours++;
      }

      if (batsmanRuns === 6) {
        data.batsmen[batsman].sixes++;
      }

      // Bowler statistics
      const bowler = event.bowler || "Unknown";

      if (!data.bowlers[bowler]) {
        data.bowlers[bowler] = {
          name: bowler,
          runsOnDeliveries: 0,
          deliveries: 0,
          wickets: 0
        };
      }

      data.bowlers[bowler].runsOnDeliveries += runs;
      data.bowlers[bowler].deliveries++;

      if (wicket) {
        data.bowlers[bowler].wickets++;
      }
    });

    const inningsResults = Object.values(inningsData).map(data => {
      const batsmen = Object.values(data.batsmen).map(player => ({
        ...player,
        strikeRate: player.deliveries > 0
          ? Number(
              ((player.runs / player.deliveries) * 100).toFixed(2)
            )
          : 0
      }));

      const bowlers = Object.values(data.bowlers).map(player => ({
        ...player,
        deliveryCount: player.deliveries
      }));

      return {
        innings: data.innings,
        battingTeam: data.battingTeam,
        totalRuns: data.totalRuns,
        totalWickets: data.totalWickets,
        totalBalls: data.totalBalls,
        runsPerOver: Object.values(data.runsPerOver),
        wicketTimeline: data.wicketTimeline,
        runRateProgression: data.runRateProgression,
        batsmen,
        bowlers
      };
    });

    res.status(200).json({
      success: true,
      matchId,
      totalEvents: events.length,
      innings: inningsResults
    });

  } catch (error) {
    console.error("Match Analytics Error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to generate match analytics"
    });
  }
};

module.exports = {
  getMatchAnalytics
};