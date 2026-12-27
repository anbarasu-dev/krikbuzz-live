
import React, {
  useEffect,
  useState,
  useCallback,
  useRef
} from "react";

import Navbar from "../components/Navbar";
import { API_BASE, WS_BASE } from "../config/api";
import MatchAnalysis from "../components/match/MatchAnalysis";
import LivePolls from "../components/match/LivePolls";

import {
  Activity,
  Radio,
  RefreshCw,
  AlertCircle,
  ArrowLeft,
  Trophy,
  MessageCircle,
  Bell,
  X,
  History,
  Trash2,
  Clock,
  Sparkles
} from "lucide-react";

const API_URL = `${API_BASE}/api/matches`;
const CRICKET_API_URL = `${API_BASE}/api/matches/live`;
const SCORECARD_API_URL = `${API_BASE}/api/matches/cricket`;
const WS_URL = `${WS_BASE}/ws?matchId=demo`;

const SEQUENCE_KEY = "krikbuzz_last_sequence";

const getLastSequence = () => {
  const sequence = Number(localStorage.getItem(SEQUENCE_KEY) || 0);
  return Number.isFinite(sequence) && sequence >= 0 ? sequence : 0;
};

const saveLastSequence = sequence => {
  const value = Number(sequence);

  if (Number.isFinite(value) && value > getLastSequence()) {
    localStorage.setItem(SEQUENCE_KEY, String(value));
  }
};

const getTeamName = team => {
  if (!team) return "Unknown Team";
  return typeof team === "string" ? team : team.name || "Unknown Team";
};

const getTeamShortName = team => {
  if (!team || typeof team === "string") return "";
  return team.shortName || "";
};

const formatOvers = balls => {
  const value = Number(balls || 0);
  return `${Math.floor(value / 6)}.${value % 6}`;
};

const getOvers = match => {
  if (match.legalBalls !== undefined) {
    return formatOvers(match.legalBalls);
  }
  return match.overs ?? "0.0";
};

const getBallColor = (label = "", wicket = false, extras = "") => {
  const value = String(label).toUpperCase();

  if (wicket || value === "W") return "bg-red-500/20 text-red-400";
  if (extras === "WD" || extras === "NB") return "bg-amber-500/20 text-amber-400";
  if (value === "6") return "bg-emerald-500 text-slate-950";
  if (value === "4") return "bg-blue-500/20 text-blue-300";

  return "bg-white/10 text-white";
};

// =====================================
// NOTIFICATION HELPERS
// =====================================

const getNotificationStyle = type => {
  switch (type) {
    case "wicket":
      return {
        title: "WICKET!",
        icon: "🏏",
        color: "border-red-500/40 bg-red-500/10",
        titleColor: "text-red-400"
      };

    case "four":
      return {
        title: "FOUR!",
        icon: "4️⃣",
        color: "border-blue-500/40 bg-blue-500/10",
        titleColor: "text-blue-400"
      };

    case "six":
      return {
        title: "SIX!",
        icon: "6️⃣",
        color: "border-emerald-500/40 bg-emerald-500/10",
        titleColor: "text-emerald-400"
      };

    case "innings_break":
      return {
        title: "INNINGS BREAK",
        icon: "⏸️",
        color: "border-amber-500/40 bg-amber-500/10",
        titleColor: "text-amber-400"
      };

    case "match_result":
      return {
        title: "MATCH RESULT",
        icon: "🏆",
        color: "border-purple-500/40 bg-purple-500/10",
        titleColor: "text-purple-400"
      };

    case "milestone":
      return {
        title: "MATCH MILESTONE!",
        icon: "🏆",
        color: "border-purple-500/40 bg-purple-500/10",
        titleColor: "text-purple-400"
      };

    default:
      return {
        title: "MATCH UPDATE",
        icon: "📢",
        color: "border-white/20 bg-white/5",
        titleColor: "text-white"
      };
  }
};

const formatNotificationTime = dateValue => {
  if (!dateValue) return "Time unavailable";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return "Time unavailable";
  }

  return date.toLocaleString();
};

// =====================================
// LIVE WIN PROBABILITY GRAPH
// =====================================

const WinProbabilityGraph = ({
  match,
  battingTeamName,
  bowlingTeamName
}) => {
  const [history, setHistory] = useState([]);

  const score = Number(match?.score || 0);
  const wickets = Number(match?.wickets || 0);
  const legalBalls = Number(match?.legalBalls || 0);
  const target = Number(match?.target || 0);

  const ballsRemaining = Math.max(0, 120 - legalBalls);
  const runsNeeded = Math.max(0, target - score);
  const wicketsRemaining = Math.max(0, 10 - wickets);

  const isChase =
    target > 0 &&
    legalBalls <= 120 &&
    wickets <= 10;

  const calculateProbability = () => {
    if (!isChase || legalBalls === 0) return null;
    if (runsNeeded === 0) return 100;

    if (ballsRemaining === 0 || wicketsRemaining === 0) {
      return 0;
    }

    const requiredRate = (runsNeeded / ballsRemaining) * 6;

    const currentRate = Number(
      match.currentRunRate ?? (score / legalBalls) * 6
    );

    const rateDifference = currentRate - requiredRate;
    const wicketFactor = wicketsRemaining / 10;
    const timeFactor = ballsRemaining / 120;

    const strength =
      rateDifference * 0.35 +
      (wicketFactor - 0.5) * 2 +
      (timeFactor - 0.5) * 1.2;

    const probability = 100 / (1 + Math.exp(-strength));

    return Math.max(1, Math.min(99, Math.round(probability)));
  };

  const battingProbability = calculateProbability();

  useEffect(() => {
    if (battingProbability === null) return;

    setHistory(previous => {
      const lastPoint = previous[previous.length - 1];

      if (
        lastPoint &&
        lastPoint.score === score &&
        lastPoint.wickets === wickets &&
        lastPoint.balls === legalBalls
      ) {
        return previous;
      }

      return [
        ...previous,
        {
          score,
          wickets,
          balls: legalBalls,
          probability: battingProbability
        }
      ].slice(-20);
    });
  }, [score, wickets, legalBalls, battingProbability]);

  if (battingProbability === null) {
    return (
      <section className="mt-8 rounded-2xl border border-white/10 bg-[#111d30] p-6">
        <div className="flex items-center gap-2">
          <Activity className="text-emerald-400" size={20} />
          <h2 className="text-xl font-black">Live Win Probability</h2>
        </div>

        <p className="mt-4 text-sm text-slate-400">
          Win probability will be available when the second innings
          begins and valid target information is available.
        </p>
      </section>
    );
  }

  const bowlingProbability = 100 - battingProbability;

  const points = history.map((point, index) => {
    const x = history.length === 1
      ? 0
      : (index / (history.length - 1)) * 100;

    return `${x},${100 - point.probability}`;
  }).join(" ");

  return (
    <section className="mt-8 overflow-hidden rounded-2xl border border-white/10 bg-[#111d30] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="text-emerald-400" size={20} />
            <h2 className="text-xl font-black">Live Win Probability</h2>
          </div>

          <p className="mt-2 text-xs text-slate-500">
            Score-based estimated match probability
          </p>
        </div>

        <span className="rounded-full bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-400">
          ● LIVE ESTIMATE
        </span>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-5">
          <p className="text-sm text-slate-400">{battingTeamName}</p>
          <p className="mt-2 text-4xl font-black text-emerald-400">
            {battingProbability}%
          </p>

          <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all duration-700"
              style={{ width: `${battingProbability}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-5">
          <p className="text-sm text-slate-400">{bowlingTeamName}</p>
          <p className="mt-2 text-4xl font-black text-blue-400">
            {bowlingProbability}%
          </p>

          <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-blue-400 transition-all duration-700"
              style={{ width: `${bowlingProbability}%` }}
            />
          </div>
        </div>
      </div>

      <div className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-bold">Probability Trend</h3>
          <span className="text-xs text-slate-500">
            Latest {history.length} updates
          </span>
        </div>

        <div className="relative h-56 overflow-hidden rounded-xl border border-white/10 bg-black/20 p-3">
          {history.length < 2 ? (
            <div className="flex h-full items-center justify-center">
              <p className="text-sm text-slate-400">
                More score updates are needed to display the trend.
              </p>
            </div>
          ) : (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="h-full w-full"
            >
              {[0, 25, 50, 75, 100].map(value => (
                <line
                  key={value}
                  x1="0"
                  y1={value}
                  x2="100"
                  y2={value}
                  stroke="rgba(255,255,255,0.10)"
                  strokeDasharray="2 2"
                  vectorEffect="non-scaling-stroke"
                />
              ))}

              <polyline
                points={points}
                fill="none"
                stroke="#34d399"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {history.map((point, index) => {
                const x = (index / (history.length - 1)) * 100;
                const y = 100 - point.probability;

                return (
                  <circle
                    key={`${point.balls}-${index}`}
                    cx={x}
                    cy={y}
                    r="1.5"
                    fill="#34d399"
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })}
            </svg>
          )}
        </div>

        <div className="mt-3 flex justify-between text-xs text-slate-500">
          <span>Earlier updates</span>
          <span>Latest update</span>
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
        <p className="text-xs leading-6 text-amber-300">
          Disclaimer: These percentages are experimental estimates
          based on the current score, required run rate, remaining
          balls and wickets. They are not official match predictions
          and do not account for player form, pitch conditions or
          other match factors.
        </p>
      </div>
    </section>
  );
};

// =====================================
// REAL CRICKET SCORECARD
// =====================================

const CricketScorecard = ({ scorecard }) => {
  if (!scorecard) return null;

  const inningsList = scorecard.scorecard || [];
  const teamScores = scorecard.score || [];
  const teams = scorecard.teams || [];

  return (
    <div className="mt-6 space-y-6">
      <div className="rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-[#14243a] to-[#0d1727] p-5">
        <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
          <Trophy size={16} />
          MATCH SCORECARD
        </div>

        <h2 className="mt-3 text-2xl font-black">
          {scorecard.name || "Match Scorecard"}
        </h2>

        <p className="mt-2 text-sm text-slate-400">
          {scorecard.venue || "Venue unavailable"} • {scorecard.date || ""}
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {teams.map((team, index) => {
            const teamInfo = (scorecard.teamInfo || []).find(
              item => item.name === team
            );

            const teamScore = teamScores.find(
              item => item.inning?.startsWith(team)
            );

            return (
              <div
                key={`${team}-${index}`}
                className="rounded-xl bg-black/20 p-4"
              >
                <div className="flex items-center gap-3">
                  {teamInfo?.img && (
                    <img
                      src={teamInfo.img}
                      alt={team}
                      className="h-10 w-10 rounded-full object-cover"
                    />
                  )}
                  <p className="font-bold">{team}</p>
                </div>

                <p className="mt-3 text-3xl font-black text-emerald-400">
                  {teamScore ? `${teamScore.r}/${teamScore.w}` : "N/A"}
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  Overs: {teamScore?.o ?? "N/A"}
                </p>
              </div>
            );
          })}
        </div>

        <p className="mt-5 border-t border-white/10 pt-4 text-sm font-bold text-emerald-400">
          {scorecard.status || "Match information"}
        </p>

        {scorecard.tossWinner && (
          <p className="mt-2 text-xs text-slate-400">
            Toss: {scorecard.tossWinner} elected to{" "}
            {scorecard.tossChoice || "play"}.
          </p>
        )}
      </div>

      {inningsList.length > 0 ? (
        inningsList.map((inningsData, inningsIndex) => {
          const battingRows = inningsData.batting || [];
          const bowlingRows = inningsData.bowling || [];

          const inningTotal = teamScores.find(
            item => item.inning === inningsData.inning
          );

          return (
            <div
              key={`${inningsData.inning}-${inningsIndex}`}
              className="overflow-hidden rounded-2xl border border-white/10 bg-[#111d30]"
            >
              <div className="border-b border-white/10 bg-white/5 p-5">
                <h3 className="text-xl font-black">
                  {inningsData.inning || `Innings ${inningsIndex + 1}`}
                </h3>

                <p className="mt-2 text-3xl font-black text-emerald-400">
                  {inningTotal
                    ? `${inningTotal.r}/${inningTotal.w}`
                    : "Score unavailable"}
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  Overs: {inningTotal?.o ?? "N/A"}
                </p>
              </div>

              <div className="p-5">
                <h4 className="mb-4 font-bold text-emerald-400">
                  Batting Scorecard
                </h4>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[650px] text-left text-sm">
                    <thead className="bg-white/5 text-xs text-slate-500">
                      <tr>
                        <th className="p-3">BATTER</th>
                        <th className="p-3">DISMISSAL</th>
                        <th className="p-3">R</th>
                        <th className="p-3">B</th>
                        <th className="p-3">4s</th>
                        <th className="p-3">6s</th>
                        <th className="p-3">SR</th>
                      </tr>
                    </thead>

                    <tbody>
                      {battingRows.map((player, index) => (
                        <tr
                          key={player.batsman?.id || index}
                          className="border-t border-white/5"
                        >
                          <td className="p-3 font-bold">
                            {player.batsman?.name || "Unknown"}
                          </td>
                          <td className="p-3 text-xs text-slate-400">
                            {player["dismissal-text"] || "Not out"}
                          </td>
                          <td className="p-3 font-black">{player.r ?? 0}</td>
                          <td className="p-3 text-slate-400">{player.b ?? 0}</td>
                          <td className="p-3 text-slate-400">{player["4s"] ?? 0}</td>
                          <td className="p-3 text-slate-400">{player["6s"] ?? 0}</td>
                          <td className="p-3 text-emerald-400">
                            {Number(player.sr || 0).toFixed(2)}
                          </td>
                        </tr>
                      ))}

                      {battingRows.length === 0 && (
                        <tr>
                          <td colSpan="7" className="p-6 text-center text-slate-500">
                            Batting information unavailable.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="border-t border-white/10 p-5">
                <h4 className="mb-4 font-bold text-emerald-400">
                  Bowling Scorecard
                </h4>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[550px] text-left text-sm">
                    <thead className="bg-white/5 text-xs text-slate-500">
                      <tr>
                        <th className="p-3">BOWLER</th>
                        <th className="p-3">O</th>
                        <th className="p-3">M</th>
                        <th className="p-3">R</th>
                        <th className="p-3">W</th>
                        <th className="p-3">WD</th>
                        <th className="p-3">NB</th>
                        <th className="p-3">ECON</th>
                      </tr>
                    </thead>

                    <tbody>
                      {bowlingRows.map((player, index) => (
                        <tr
                          key={player.bowler?.id || index}
                          className="border-t border-white/5"
                        >
                          <td className="p-3 font-bold">
                            {player.bowler?.name || "Unknown"}
                          </td>
                          <td className="p-3">{player.o ?? 0}</td>
                          <td className="p-3">{player.m ?? 0}</td>
                          <td className="p-3">{player.r ?? 0}</td>
                          <td className="p-3 font-black text-emerald-400">
                            {player.w ?? 0}
                          </td>
                          <td className="p-3">{player.wd ?? 0}</td>
                          <td className="p-3">{player.nb ?? 0}</td>
                          <td className="p-3 text-emerald-400">
                            {Number(player.eco || 0).toFixed(2)}
                          </td>
                        </tr>
                      ))}

                      {bowlingRows.length === 0 && (
                        <tr>
                          <td colSpan="8" className="p-6 text-center text-slate-500">
                            Bowling information unavailable.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="border-t border-white/10 p-5">
                <h4 className="font-bold">Extras & Innings Summary</h4>

                <p className="mt-2 text-sm text-slate-400">
                  {inningsData.extras &&
                  Object.keys(inningsData.extras).length > 0
                    ? JSON.stringify(inningsData.extras)
                    : "Extras breakdown not provided by API."}
                </p>

                <p className="mt-2 text-sm text-slate-400">
                  {inningsData.totals &&
                  Object.keys(inningsData.totals).length > 0
                    ? JSON.stringify(inningsData.totals)
                    : "Detailed totals not provided by API."}
                </p>

                <p className="mt-3 font-bold text-emerald-400">
                  Total: {inningTotal
                    ? `${inningTotal.r}/${inningTotal.w} (${inningTotal.o} overs)`
                    : "Unavailable"}
                </p>
              </div>
            </div>
          );
        })
      ) : (
        <div className="rounded-xl border border-white/10 bg-[#111d30] p-6 text-center text-slate-400">
          Detailed innings scorecard unavailable.
        </div>
      )}
    </div>
  );
};

// =====================================
// LIVE MATCH PAGE
// =====================================

function LiveMatch() {
  const [match, setMatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);

  const [liveMatches, setLiveMatches] = useState([]);
  const [upcomingMatches, setUpcomingMatches] = useState([]);
  const [completedMatches, setCompletedMatches] = useState([]);
  const [cricketLoading, setCricketLoading] = useState(true);
  const [cricketError, setCricketError] = useState("");

  const [selectedMatch, setSelectedMatch] = useState(null);
  const [scorecard, setScorecard] = useState(null);
  const [scorecardLoading, setScorecardLoading] = useState(false);
  const [scorecardError, setScorecardError] = useState("");

  const [notifications, setNotifications] = useState([]);
  const [notificationHistory, setNotificationHistory] = useState([]);

  // AI COMMENTARY STATE
  const [aiCommentaryBySeq, setAiCommentaryBySeq] = useState({});
  const [lastAiCommentaryAt, setLastAiCommentaryAt] = useState(null);

  const socketRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const notificationIdsRef = useRef(new Set());

  // =====================================
  // MILESTONE TRACKING
  // =====================================

  const previousMatchRef = useRef(null);
  const milestoneIdsRef = useRef(new Set());

  const getToken = () => localStorage.getItem("token");

  // =====================================
  // PROCESS MATCH MILESTONES
  // =====================================

  const processMatchMilestones = useCallback(currentMatch => {
    if (!currentMatch) return;

    const innings = Number(
      currentMatch.currentInnings || currentMatch.innings || 1
    );

    const score = Number(currentMatch.score || 0);
    const wickets = Number(currentMatch.wickets || 0);

    const previous = previousMatchRef.current;

    // Establish the first score as the baseline.
    if (!previous) {
      previousMatchRef.current = {
        innings,
        score,
        wickets
      };
      return;
    }

    // Reset tracking when a new innings begins.
    if (previous.innings !== innings) {
      milestoneIdsRef.current.clear();

      previousMatchRef.current = {
        innings,
        score,
        wickets
      };

      return;
    }

    // Handle a reset or restarted demo match.
    if (score < previous.score || wickets < previous.wickets) {
      milestoneIdsRef.current.clear();

      previousMatchRef.current = {
        innings,
        score,
        wickets
      };

      return;
    }

    const newMilestones = [];

    // RUN MILESTONES
    [50, 100, 150].forEach(threshold => {
      if (previous.score < threshold && score >= threshold) {
        newMilestones.push({
          id: `milestone-${innings}-runs-${threshold}`,
          type: "milestone",
          title: `${threshold} RUNS REACHED!`,
          message: `${currentMatch.battingTeam || "The batting team"} have reached ${threshold} runs!`,
          innings,
          score,
          wickets,
          createdAt: new Date().toISOString()
        });
      }
    });

    // WICKET MILESTONES
    [5, 10].forEach(threshold => {
      if (previous.wickets < threshold && wickets >= threshold) {
        newMilestones.push({
          id: `milestone-${innings}-wickets-${threshold}`,
          type: "milestone",
          title: `${threshold} WICKETS DOWN!`,
          message: `${currentMatch.battingTeam || "The batting team"} have lost ${threshold} wickets!`,
          innings,
          score,
          wickets,
          createdAt: new Date().toISOString()
        });
      }
    });

    // Save current score for the next comparison.
    previousMatchRef.current = {
      innings,
      score,
      wickets
    };

    // Prevent duplicate milestone notifications.
    const freshMilestones = newMilestones.filter(notification => {
      if (milestoneIdsRef.current.has(notification.id)) {
        return false;
      }

      milestoneIdsRef.current.add(notification.id);
      notificationIdsRef.current.add(notification.id);

      return true;
    });

    if (freshMilestones.length > 0) {
      setNotifications(previousNotifications => [
        ...freshMilestones,
        ...previousNotifications
      ].slice(0, 5));

      setNotificationHistory(previousHistory => [
        ...freshMilestones,
        ...previousHistory
      ].slice(0, 100));

      freshMilestones.forEach(notification => {
        console.log("Match milestone reached:", notification);
      });
    }
  }, []);

  // =====================================
  // FETCH DEMO MATCH
  // =====================================

  const fetchMatch = useCallback(async () => {
    try {
      const token = getToken();

      if (!token) {
        window.location.href = "/login";
        return;
      }

      const response = await fetch(API_URL, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (response.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.href = "/login";
        return;
      }

      if (!response.ok) {
        throw new Error("Unable to fetch live match");
      }

      const data = await response.json();

      const demoMatch = (data.matches || []).find(
        item => item.matchId === "demo"
      );

      if (!demoMatch) {
        throw new Error("Demo match not found in MongoDB");
      }

      // Check for newly reached milestones.
      processMatchMilestones(demoMatch);

      setMatch(demoMatch);
      setError("");
      setLoading(false);
    } catch (err) {
      setError(err.message || "Unable to load match");
      setLoading(false);
    }
  }, [processMatchMilestones]);

  // =====================================
  // FETCH MATCH CATEGORIES
  // =====================================

  const fetchCricketMatches = useCallback(async () => {
    try {
      const token = getToken();
      if (!token) return;

      const response = await fetch(CRICKET_API_URL, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error("Unable to fetch match categories");
      }

      const data = await response.json();

      setLiveMatches(data.liveMatches || []);
      setUpcomingMatches(data.upcomingMatches || []);
      setCompletedMatches(data.completedMatches || []);
      setCricketError("");
    } catch (err) {
      setCricketError(err.message);
    } finally {
      setCricketLoading(false);
    }
  }, []);

  // =====================================
  // FETCH REAL SCORECARD
  // =====================================

  const fetchScorecard = async cricketMatch => {
    try {
      const token = getToken();

      if (!token) {
        window.location.href = "/login";
        return;
      }

      const matchId = cricketMatch.matchId || cricketMatch.id;

      if (!matchId) {
        setScorecardError("Match ID is missing");
        return;
      }

      setSelectedMatch(cricketMatch);
      setScorecard(null);
      setScorecardError("");
      setScorecardLoading(true);

      const response = await fetch(
        `${SCORECARD_API_URL}/${encodeURIComponent(matchId)}`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to fetch scorecard");
      }

      if (!data.scorecard) {
        throw new Error("Scorecard data is unavailable");
      }

      setScorecard(data.scorecard);
    } catch (err) {
      setScorecardError(err.message || "Unable to fetch scorecard");
    } finally {
      setScorecardLoading(false);
    }
  };

  // =====================================
  // NOTIFICATION ACTIONS
  // =====================================

  const dismissNotification = id => {
    setNotifications(previous =>
      previous.filter(item => item.id !== id)
    );
  };

  const clearNotificationHistory = () => {
    setNotificationHistory([]);
  };

  // =====================================
  // WEBSOCKET + AUTOMATIC REFRESH
  // =====================================

  useEffect(() => {
    let active = true;

    fetchMatch();
    fetchCricketMatches();

    const refreshTimer = setInterval(() => {
      if (!active) return;
      fetchMatch();
      fetchCricketMatches();
    }, 4000);

    const connectWebSocket = () => {
      if (!active) return;

      const existingSocket = socketRef.current;

      if (
        existingSocket &&
        (
          existingSocket.readyState === WebSocket.CONNECTING ||
          existingSocket.readyState === WebSocket.OPEN
        )
      ) {
        return;
      }

      const token = getToken();

      if (!token) {
        window.location.href = "/login";
        return;
      }

      try {
        const lastSequence = getLastSequence();
        const reconnectUrl = `${WS_URL}&since=${lastSequence}`;

        const newSocket = new WebSocket(reconnectUrl);
        socketRef.current = newSocket;

        newSocket.onopen = () => {
          if (!active || socketRef.current !== newSocket) {
            newSocket.close();
            return;
          }

          newSocket.send(JSON.stringify({
            type: "authenticate",
            token
          }));
        };

        newSocket.onmessage = event => {
          if (!active || socketRef.current !== newSocket) return;

          try {
            const data = JSON.parse(event.data);

            if (data.type === "connected") {
              setConnected(true);

              console.log(
                "WebSocket connected. Last sequence:",
                getLastSequence()
              );

              fetchMatch();
              return;
            }

            if (data.type === "replay:complete") {
              console.log("Ball replay completed:", data);
              return;
            }

            // =====================================
            // AI COMMENTARY EVENT
            // =====================================

            if (
              data.type === "ai_commentary" &&
              data.matchId === "demo" &&
              data.commentary
            ) {
              const sequence = Number(data.seq);

              if (!Number.isFinite(sequence) || sequence <= 0) {
                return;
              }

              const commentary = String(data.commentary).trim();

              if (!commentary) return;

              setLastAiCommentaryAt(new Date());

              setAiCommentaryBySeq(previous => ({
                ...previous,
                [sequence]: commentary
              }));

              setMatch(previous => {
                if (!previous) return previous;

                const updatedRecentBalls = (
                  previous.recentBalls || []
                ).map(ball => (
                  Number(ball.seq) === sequence
                    ? { ...ball, aiCommentary: commentary }
                    : ball
                ));

                const updatedOverHistory = (
                  previous.overHistory || []
                ).map(over => ({
                  ...over,
                  balls: (over.balls || []).map(ball => (
                    Number(ball.seq) === sequence
                      ? { ...ball, aiCommentary: commentary }
                      : ball
                  ))
                }));

                return {
                  ...previous,
                  recentBalls: updatedRecentBalls,
                  overHistory: updatedOverHistory
                };
              });

              console.log(
                `AI Commentary received for ball ${sequence}:`,
                commentary
              );

              return;
            }

            // =====================================
            // MATCH NOTIFICATIONS
            // =====================================

            if (
              data.type === "match:notification" &&
              data.matchId === "demo" &&
              data.notification
            ) {
              const notification = data.notification;

              const notificationId =
                notification.id ||
                `${notification.type}-${notification.seq || Date.now()}`;

              if (notificationIdsRef.current.has(notificationId)) {
                return;
              }

              const validTypes = [
                "wicket",
                "four",
                "six",
                "innings_break",
                "match_result",
                "milestone"
              ];

              if (!validTypes.includes(notification.type)) {
                return;
              }

              notificationIdsRef.current.add(notificationId);

              if (notificationIdsRef.current.size > 100) {
                const firstId =
                  notificationIdsRef.current.values().next().value;

                notificationIdsRef.current.delete(firstId);
              }

              const receivedNotification = {
                ...notification,
                id: notificationId,
                createdAt: notification.createdAt || new Date().toISOString()
              };

              setNotifications(previous => [
                receivedNotification,
                ...previous
              ].slice(0, 5));

              setNotificationHistory(previous => [
                receivedNotification,
                ...previous
              ].slice(0, 100));

              console.log(
                "Match notification saved to history:",
                receivedNotification
              );

              return;
            }

            // =====================================
            // BALL EVENT
            // =====================================

            if (
              data.type === "ball" &&
              data.matchId === "demo"
            ) {
              const sequence = Number(data.seq || 0);
              const previousSequence = getLastSequence();

              if (sequence > 0 && sequence <= previousSequence) {
                console.log("Duplicate ball ignored:", sequence);
                return;
              }

              if (
                sequence > 0 &&
                previousSequence > 0 &&
                sequence > previousSequence + 1
              ) {
                console.warn(
                  "Missing ball sequence:",
                  previousSequence + 1,
                  "to",
                  sequence - 1
                );

                fetchMatch();
                return;
              }

              if (
                sequence > 0 &&
                (
                  previousSequence === 0 ||
                  sequence === previousSequence + 1
                )
              ) {
                saveLastSequence(sequence);
              }

              fetchMatch();
              return;
            }

            if (data.type === "replay:gap") {
              console.warn(
                "Some previous ball events are unavailable.",
                data
              );

              fetchMatch();
              return;
            }
          } catch (err) {
            console.error("WebSocket message error:", err);
          }
        };

        newSocket.onclose = event => {
          if (socketRef.current === newSocket) {
            socketRef.current = null;
          }

          if (!active) return;

          setConnected(false);

          if (event.code === 1008) {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            window.location.href = "/login";
            return;
          }

          if (reconnectTimerRef.current) {
            clearTimeout(reconnectTimerRef.current);
          }

          console.log("WebSocket disconnected. Reconnecting in 3 seconds...");

          reconnectTimerRef.current = setTimeout(() => {
            reconnectTimerRef.current = null;

            if (active) connectWebSocket();
          }, 3000);
        };

        newSocket.onerror = error => {
          console.error("WebSocket error:", error);

          if (
            newSocket.readyState === WebSocket.CONNECTING ||
            newSocket.readyState === WebSocket.OPEN
          ) {
            newSocket.close();
          }
        };
      } catch (err) {
        console.error("WebSocket connection error:", err);
        setConnected(false);

        if (reconnectTimerRef.current) {
          clearTimeout(reconnectTimerRef.current);
        }

        reconnectTimerRef.current = setTimeout(() => {
          reconnectTimerRef.current = null;

          if (active) connectWebSocket();
        }, 3000);
      }
    };

    connectWebSocket();

    return () => {
      active = false;
      clearInterval(refreshTimer);

      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }

      const currentSocket = socketRef.current;
      socketRef.current = null;

      if (
        currentSocket &&
        currentSocket.readyState !== WebSocket.CLOSED
      ) {
        currentSocket.close();
      }

      setConnected(false);
    };
  }, [fetchMatch, fetchCricketMatches]);

  // =====================================
  // MATCH CATEGORY CARD
  // =====================================

  const renderMatchSection = (
    title,
    matches,
    statusColor,
    emptyMessage
  ) => (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-xl font-bold">{title}</h3>

        <span className="rounded-full bg-white/5 px-3 py-1 text-xs font-bold text-slate-400">
          {matches.length} Matches
        </span>
      </div>

      {matches.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#111d30] p-6 text-center">
          <p className="text-sm text-slate-400">{emptyMessage}</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {matches.map((item, index) => {
            const teams = item.teams || [];
            const teamNames = teams.map(getTeamName);
            const isDemo = item.matchId === "demo";

            const canOpen =
              title === "Live Matches" ||
              title === "Completed Matches";

            return (
              <article
                key={item.matchId || item.id || index}
                role={canOpen ? "button" : undefined}
                tabIndex={canOpen ? 0 : undefined}
                onClick={() => {
                  if (canOpen) fetchScorecard(item);
                }}
                onKeyDown={event => {
                  if (
                    canOpen &&
                    (event.key === "Enter" || event.key === " ")
                  ) {
                    event.preventDefault();
                    fetchScorecard(item);
                  }
                }}
                className={`rounded-2xl border border-white/10 bg-[#111d30] p-5 transition duration-300 hover:border-emerald-500/40 hover:shadow-lg hover:shadow-emerald-500/10 ${
                  canOpen
                    ? "cursor-pointer hover:-translate-y-1 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded-full px-3 py-1.5 text-[10px] font-bold ${statusColor}`}>
                    {title.toUpperCase()}
                  </span>

                  <span className="text-xs text-slate-500">
                    {item.date
                      ? new Date(item.date).toLocaleDateString()
                      : "Match"}
                  </span>
                </div>

                <h4 className="mt-5 text-lg font-bold">
                  {item.name || teamNames.join(" vs ") || "Cricket Match"}
                </h4>

                {isDemo && (
                  <p className="mt-2 text-xs font-bold text-emerald-400">
                    MONGODB DEMO MATCH
                  </p>
                )}

                {typeof item.score === "number" && (
                  <div className="mt-4 rounded-xl bg-black/20 p-3">
                    <p className="text-lg font-black text-emerald-400">
                      {item.battingTeam || teamNames[0]}:{" "}
                      {item.score}/{item.wickets || 0}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      Overs: {getOvers(item)}
                    </p>
                  </div>
                )}

                {item.status && (
                  <p className="mt-4 border-t border-white/10 pt-4 text-sm text-slate-400">
                    {item.status}
                  </p>
                )}

                {canOpen ? (
                  <p className="mt-4 flex items-center justify-between border-t border-white/10 pt-4 text-xs font-bold text-emerald-400">
                    View Match Scorecard
                    <span>→</span>
                  </p>
                ) : (
                  <p className="mt-4 text-xs text-amber-400">
                    Upcoming fixture
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );

  // =====================================
  // LOADING SCREEN
  // =====================================

  if (loading) {
    return (
      <div className="min-h-screen bg-[#080f1c] text-white">
        <Navbar />

        <div className="flex min-h-[70vh] flex-col items-center justify-center">
          <RefreshCw className="animate-spin text-emerald-400" size={36} />

          <p className="mt-4 text-slate-400">
            Loading live match...
          </p>
        </div>
      </div>
    );
  }

  // =====================================
  // ERROR SCREEN
  // =====================================

  if (!match) {
    return (
      <div className="min-h-screen bg-[#080f1c] text-white">
        <Navbar />

        <div className="mx-auto max-w-xl px-4 py-20 text-center">
          <AlertCircle className="mx-auto text-red-400" size={40} />

          <h2 className="mt-4 text-2xl font-bold">
            Unable to load match
          </h2>

          <p className="mt-2 text-sm text-slate-400">{error}</p>

          <button
            onClick={fetchMatch}
            className="mt-6 rounded-lg bg-emerald-500 px-5 py-3 font-bold text-slate-950"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  // =====================================
  // MATCH DATA
  // =====================================

  const teams = match.teams || [];
  const firstTeam = teams[0] || {};
  const secondTeam = teams[1] || {};

  const battingTeamName =
    match.battingTeam || getTeamName(firstTeam);

  const bowlingTeamName =
    match.bowlingTeam || getTeamName(secondTeam);

  const battingTeamShort = getTeamShortName(firstTeam);
  const innings = match.currentInnings || match.innings || 1;

  const score = Number(match.score || 0);
  const wickets = Number(match.wickets || 0);
  const overs = getOvers(match);
  const target = Number(match.target || 0);
  const legalBalls = Number(match.legalBalls || 0);

  const ballsRemaining = Math.max(0, 120 - legalBalls);
  const runsNeeded = Math.max(0, target - score);

  const currentRunRate =
    match.currentRunRate ??
    (legalBalls > 0 ? (score / legalBalls) * 6 : 0);

  const requiredRunRate =
    ballsRemaining > 0 && target > 0
      ? (runsNeeded / ballsRemaining) * 6
      : 0;

  const batsmen = match.batsmen || [];
  const bowler = match.bowler || {};
  const bowlers = match.bowlers || [];
  const recentBalls = match.recentBalls || [];

  const overHistory = [...(match.overHistory || [])].sort(
    (a, b) => a.overNumber - b.overNumber
  );

  const lastSixBalls = recentBalls.slice(0, 6);

  const lastOverRuns = lastSixBalls.reduce(
    (total, ball) => total + Number(ball.runs || 0),
    0
  );

  // =====================================
  // MAIN DASHBOARD
  // =====================================

  return (
    <div className="min-h-screen bg-[#080f1c] text-white">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 md:px-8">

        {/* HEADER */}

        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[3px] text-emerald-400">
              <Activity size={16} />
              Match Centre
            </div>

            <h1 className="mt-3 text-3xl font-black md:text-4xl">
              Live Cricket Dashboard
            </h1>

            <p className="mt-2 text-sm text-slate-400">
              Follow every ball. Experience every moment.
            </p>
          </div>

          <div className="rounded-full border border-red-500/20 bg-red-500/10 px-4 py-2">
            <span className="text-xs font-bold tracking-widest text-red-400">
              ● {match.simulationRunning ? "LIVE SIMULATION" : "MATCH DATA"}
            </span>
          </div>
        </div>

        {/* LIVE POPUP NOTIFICATIONS */}

        {notifications.length > 0 && (
          <section className="mb-8">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell size={18} className="text-emerald-400" />

                <h2 className="text-lg font-black">
                  Live Match Notifications
                </h2>

                <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-xs font-bold text-emerald-400">
                  {notifications.length}
                </span>
              </div>

              <button
                onClick={() => setNotifications([])}
                className="text-xs font-bold text-slate-400 transition hover:text-white"
              >
                Dismiss all
              </button>
            </div>

            <div className="space-y-3">
              {notifications.map(notification => {
                const style = getNotificationStyle(notification.type);

                return (
                  <div
                    key={notification.id}
                    className={`flex items-start gap-4 rounded-2xl border p-4 ${style.color}`}
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-black/20 text-2xl">
                      {style.icon}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className={`font-black ${style.titleColor}`}>
                          {notification.title || style.title}
                        </h3>

                        <span className="rounded-full bg-black/20 px-2 py-1 text-[10px] font-bold text-slate-400">
                          LIVE
                        </span>
                      </div>

                      <p className="mt-1 text-sm leading-6 text-slate-200">
                        {notification.message || "A new match event occurred."}
                      </p>

                      {notification.seq && (
                        <p className="mt-2 text-[10px] text-slate-500">
                          Ball sequence: {notification.seq}
                        </p>
                      )}

                      {notification.type === "milestone" && (
                        <p className="mt-2 text-[10px] font-bold text-purple-300">
                          INNINGS {notification.innings} • {notification.score}/{notification.wickets}
                        </p>
                      )}
                    </div>

                    <button
                      onClick={() => dismissNotification(notification.id)}
                      aria-label="Dismiss notification"
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-black/20 hover:text-white"
                    >
                      <X size={18} />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* NOTIFICATION HISTORY */}

        <section className="mb-10 overflow-hidden rounded-2xl border border-white/10 bg-[#111d30]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-5">
            <div>
              <div className="flex items-center gap-2">
                <History size={20} className="text-emerald-400" />

                <h2 className="text-xl font-black">
                  Notification History
                </h2>

                <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-xs font-bold text-emerald-400">
                  {notificationHistory.length}
                </span>
              </div>

              <p className="mt-2 text-xs text-slate-500">
                Previous match events received during this session.
              </p>
            </div>

            <button
              onClick={clearNotificationHistory}
              disabled={notificationHistory.length === 0}
              className="flex items-center gap-2 rounded-lg border border-red-500/20 px-3 py-2 text-xs font-bold text-red-400 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 size={14} />
              Clear History
            </button>
          </div>

          {notificationHistory.length === 0 ? (
            <div className="p-8 text-center">
              <Bell size={30} className="mx-auto text-slate-600" />

              <p className="mt-3 font-bold text-slate-400">
                No notifications yet
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Wickets, fours, sixes and match events will appear here.
              </p>
            </div>
          ) : (
            <div className="max-h-[520px] divide-y divide-white/5 overflow-y-auto">
              {notificationHistory.map((notification, index) => {
                const style = getNotificationStyle(notification.type);

                return (
                  <div
                    key={notification.id || index}
                    className="flex items-start gap-4 p-4 transition hover:bg-white/[0.03]"
                  >
                    <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-xl ${style.color}`}>
                      {style.icon}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className={`font-black ${style.titleColor}`}>
                          {notification.title || style.title}
                        </h3>

                        <span className="rounded-full bg-white/5 px-2 py-1 text-[10px] font-bold uppercase text-slate-400">
                          {notification.type.replace("_", " ")}
                        </span>
                      </div>

                      <p className="mt-1 text-sm leading-6 text-slate-300">
                        {notification.message || "A match event occurred."}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-4 text-[10px] text-slate-500">
                        <span className="flex items-center gap-1">
                          <Clock size={12} />
                          {formatNotificationTime(notification.createdAt)}
                        </span>

                        {notification.seq && (
                          <span>
                            Ball sequence: {notification.seq}
                          </span>
                        )}

                        {notification.innings && (
                          <span>
                            Innings: {notification.innings}
                          </span>
                        )}

                        {notification.type === "milestone" && (
                          <span>
                            Score: {notification.score}/{notification.wickets}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* MATCH CENTRE */}

        <section className="mb-10">
          <div className="mb-6">
            <div className="flex items-center gap-2 text-emerald-400">
              <Radio size={18} />

              <span className="text-xs font-bold uppercase tracking-widest">
                MongoDB Match Integration
              </span>
            </div>

            <h2 className="mt-2 text-2xl font-black">
              Cricket Match Centre
            </h2>

            <p className="mt-2 text-sm text-slate-400">
              Live, upcoming and completed matches.
            </p>
          </div>

          {cricketLoading ? (
            <div className="rounded-2xl border border-white/10 bg-[#111d30] p-8 text-center">
              <RefreshCw className="mx-auto animate-spin text-emerald-400" />

              <p className="mt-3 text-slate-400">
                Loading cricket matches...
              </p>
            </div>
          ) : cricketError ? (
            <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-6 text-center">
              <AlertCircle className="mx-auto text-red-400" size={28} />

              <p className="mt-3 text-sm text-red-300">
                {cricketError}
              </p>

              <button
                onClick={fetchCricketMatches}
                className="mt-4 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950"
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="space-y-8">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-center">
                  <p className="text-2xl font-black text-emerald-400">
                    {liveMatches.length}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">Live</p>
                </div>

                <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 text-center">
                  <p className="text-2xl font-black text-amber-400">
                    {upcomingMatches.length}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">Upcoming</p>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-center">
                  <p className="text-2xl font-black text-slate-300">
                    {completedMatches.length}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">Completed</p>
                </div>
              </div>

              {selectedMatch ? (
                <div className="rounded-2xl border border-white/10 bg-[#111d30] p-6">
                  <button
                    onClick={() => {
                      setSelectedMatch(null);
                      setScorecard(null);
                      setScorecardError("");
                    }}
                    className="mb-5 flex items-center gap-2 text-sm text-slate-300 transition hover:text-emerald-400"
                  >
                    <ArrowLeft size={16} />
                    Back to Matches
                  </button>

                  {scorecardLoading ? (
                    <div className="p-8 text-center">
                      <RefreshCw className="mx-auto animate-spin text-emerald-400" />

                      <p className="mt-3 text-slate-400">
                        Loading scorecard...
                      </p>
                    </div>
                  ) : scorecardError ? (
                    <div className="text-center">
                      <AlertCircle className="mx-auto text-red-400" />

                      <p className="mt-3 text-red-300">
                        {scorecardError}
                      </p>

                      <button
                        onClick={() => fetchScorecard(selectedMatch)}
                        className="mt-4 rounded-lg bg-emerald-500 px-4 py-2 font-bold text-slate-950"
                      >
                        Try Again
                      </button>
                    </div>
                  ) : scorecard ? (
                    <CricketScorecard scorecard={scorecard} />
                  ) : null}
                </div>
              ) : (
                <div className="space-y-8">
                  {renderMatchSection(
                    "Live Matches",
                    liveMatches,
                    "bg-emerald-500/10 text-emerald-400",
                    "No live matches currently available."
                  )}

                  {renderMatchSection(
                    "Upcoming Matches",
                    upcomingMatches,
                    "bg-amber-500/10 text-amber-400",
                    "No upcoming matches available."
                  )}

                  {renderMatchSection(
                    "Completed Matches",
                    completedMatches,
                    "bg-slate-500/10 text-slate-300",
                    "No completed matches available."
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* LIVE SCOREBOARD */}

        <section className="rounded-3xl border border-emerald-500/20 bg-gradient-to-br from-[#14243a] to-[#0d1727] p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="rounded-full bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-400">
              T20 • INNINGS {innings}
            </span>

            <span className={`text-xs font-bold ${
              connected ? "text-emerald-400" : "text-amber-400"
            }`}>
              ● {connected ? "WEBSOCKET CONNECTED" : "CONNECTING..."}
            </span>
          </div>

          <div className="mt-8 grid items-center gap-6 md:grid-cols-3">
            <div>
              <p className="text-sm text-slate-400">{battingTeamName}</p>

              <h2 className="mt-2 text-4xl font-black md:text-5xl">
                {score}/{wickets}
              </h2>

              <p className="mt-2 text-sm text-slate-400">
                Overs {overs}
              </p>
            </div>

            <div className="text-center">
              <p className="text-sm font-bold text-slate-500">VS</p>

              <div className="mx-auto mt-3 h-px max-w-24 bg-white/10" />

              <p className="mt-3 text-xs text-emerald-400">
                {String(match.status || "LIVE").toUpperCase()}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Match ID: {match.matchId}
              </p>
            </div>

            <div className="md:text-right">
              <p className="text-sm text-slate-400">{bowlingTeamName}</p>

              <h2 className="mt-2 text-2xl font-black md:text-3xl">
                {getTeamName(secondTeam)}
              </h2>

              <p className="mt-2 text-sm text-slate-400">
                {target > 0 ? `Target: ${target}` : "First innings"}
              </p>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="rounded-xl bg-black/20 p-4">
              <p className="text-xs text-slate-500">Current Run Rate</p>
              <p className="mt-2 text-xl font-black text-emerald-400">
                {Number(currentRunRate).toFixed(2)}
              </p>
            </div>

            <div className="rounded-xl bg-black/20 p-4">
              <p className="text-xs text-slate-500">Required Run Rate</p>
              <p className="mt-2 text-xl font-black text-amber-400">
                {Number(requiredRunRate).toFixed(2)}
              </p>
            </div>

            <div className="rounded-xl bg-black/20 p-4">
              <p className="text-xs text-slate-500">Wickets</p>
              <p className="mt-2 text-xl font-black">{wickets}/10</p>
            </div>

            <div className="rounded-xl bg-black/20 p-4">
              <p className="text-xs text-slate-500">Balls Remaining</p>
              <p className="mt-2 text-xl font-black">{ballsRemaining}</p>
            </div>
          </div>

          {target > 0 && (
            <div className="mt-5 rounded-xl border border-white/10 bg-black/20 p-4 text-center">
              <p className="font-bold text-emerald-400">
                {runsNeeded > 0
                  ? `${battingTeamShort || battingTeamName} need ${runsNeeded} runs from ${ballsRemaining} balls`
                  : "Target reached"}
              </p>
            </div>
          )}
        </section>

        {/* MATCH ANALYSIS */}

        <section className="mt-8">
          <MatchAnalysis />
        </section>

        {/* LIVE MATCH POLLS */}

        <section className="mt-8">
          <LivePolls matchId="demo" />
        </section>

        {/* LIVE WIN PROBABILITY GRAPH */}

        <WinProbabilityGraph
          match={match}
          battingTeamName={battingTeamName}
          bowlingTeamName={bowlingTeamName}
        />

        {/* OVER HISTORY */}

        <section className="mt-10">
          <div className="mb-5">
            <h2 className="text-2xl font-black">
              Over-by-Over Scorecard
            </h2>

            <p className="mt-2 text-sm text-slate-400">
              Delivery history and runs scored in each over.
            </p>
          </div>

          {overHistory.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {overHistory.map(over => (
                <div
                  key={over.overNumber}
                  className="rounded-2xl border border-white/10 bg-[#111d30] p-5"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold">
                      Over {over.overNumber}
                    </h3>

                    <div className="text-right">
                      <p className="text-2xl font-black text-emerald-400">
                        {over.runs} Runs
                      </p>

                      <p className="text-xs text-slate-400">
                        {over.wickets} Wickets
                      </p>
                    </div>
                  </div>

                  <div className="my-5 border-t border-white/10" />

                  <div className="flex flex-wrap gap-2">
                    {(over.balls || []).map((ball, index) => (
                      <div
                        key={ball.seq || index}
                        title={ball.commentary}
                        className={`flex h-10 min-w-10 items-center justify-center rounded-full px-3 text-sm font-bold ${getBallColor(
                          ball.label,
                          ball.wicket,
                          ball.extras
                        )}`}
                      >
                        {ball.label}
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 space-y-2">
                    {(over.balls || []).map((ball, index) => (
                      <div
                        key={ball.seq || index}
                        className="flex items-start justify-between gap-3 text-xs"
                      >
                        <span className="shrink-0 font-bold text-slate-500">
                          {ball.overBall}
                        </span>

                        <div className="flex-1">
                          <p className="text-slate-300">
                            {ball.commentary}
                          </p>

                          {(ball.aiCommentary || aiCommentaryBySeq[ball.seq]) && (
                            <div className="mt-2 rounded-lg border border-purple-500/20 bg-purple-500/5 p-2">
                              <p className="flex items-center gap-1 text-[10px] font-bold text-purple-300">
                                <Sparkles size={12} />
                                KRIKBUZZ AI
                              </p>

                              <p className="mt-1 text-xs leading-5 text-purple-100">
                                {ball.aiCommentary || aiCommentaryBySeq[ball.seq]}
                              </p>
                            </div>
                          )}
                        </div>

                        <span className="shrink-0 font-bold text-emerald-400">
                          {ball.runs} R
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-[#111d30] p-8 text-center">
              <p className="text-slate-400">
                Waiting for over history...
              </p>
            </div>
          )}
        </section>

        {/* DEMO BATTING AND BOWLING SCORECARDS */}

        <section className="mt-10 grid gap-6 lg:grid-cols-5">
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#111d30] lg:col-span-3">
            <div className="flex items-center justify-between border-b border-white/10 p-5">
              <div>
                <h2 className="font-bold">Batting Scorecard</h2>

                <p className="mt-1 text-xs text-slate-500">
                  {battingTeamName} • Innings {innings}
                </p>
              </div>

              <span className="rounded-lg bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-400">
                BAT
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[450px] text-left text-sm">
                <thead className="bg-white/5 text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-4">BATTER</th>
                    <th className="px-3 py-4">R</th>
                    <th className="px-3 py-4">B</th>
                    <th className="px-3 py-4">SR</th>
                  </tr>
                </thead>

                <tbody>
                  {batsmen.map((player, index) => (
                    <tr
                      key={player._id || index}
                      className="border-t border-white/5"
                    >
                      <td className="px-5 py-4 font-semibold">
                        {player.name}

                        {player.striker && (
                          <span className="ml-2 text-emerald-400">*</span>
                        )}
                      </td>

                      <td className="px-3 py-4 font-bold">
                        {player.runs || 0}
                      </td>

                      <td className="px-3 py-4 text-slate-400">
                        {player.balls || 0}
                      </td>

                      <td className="px-3 py-4 text-emerald-400">
                        {player.balls > 0
                          ? (player.runs / player.balls * 100).toFixed(2)
                          : "0.00"}
                      </td>
                    </tr>
                  ))}

                  {batsmen.length === 0 && (
                    <tr>
                      <td colSpan="4" className="p-6 text-center text-slate-500">
                        Waiting for batting information...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <p className="border-t border-white/10 px-5 py-3 text-xs text-slate-500">
              * Current striker
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#111d30] lg:col-span-2">
            <div className="border-b border-white/10 p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-bold">Bowling Scorecard</h2>
                <Radio size={20} className="text-emerald-400" />
              </div>

              <p className="mt-1 text-xs text-slate-500">
                {bowlingTeamName}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[450px] text-left text-xs">
                <thead className="bg-white/5 text-slate-500">
                  <tr>
                    <th className="px-4 py-4">BOWLER</th>
                    <th className="px-3 py-4">O</th>
                    <th className="px-3 py-4">R</th>
                    <th className="px-3 py-4">W</th>
                    <th className="px-3 py-4">ECON</th>
                  </tr>
                </thead>

                <tbody>
                  {bowlers.map((player, index) => (
                    <tr
                      key={player.name || index}
                      className="border-t border-white/5"
                    >
                      <td className="px-4 py-4 font-semibold">
                        {player.name}
                      </td>

                      <td className="px-3 py-4">
                        {formatOvers(player.balls || 0)}
                      </td>

                      <td className="px-3 py-4">
                        {player.runs || 0}
                      </td>

                      <td className="px-3 py-4 font-bold text-emerald-400">
                        {player.wickets || 0}
                      </td>

                      <td className="px-3 py-4">
                        {player.balls > 0
                          ? (player.runs / (player.balls / 6)).toFixed(2)
                          : "0.00"}
                      </td>
                    </tr>
                  ))}

                  {bowlers.length === 0 && (
                    <tr>
                      <td colSpan="5" className="p-6 text-center text-slate-500">
                        Waiting for bowling statistics...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* CURRENT BOWLER AND RECENT BALLS */}

        <section className="mt-6 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#111d30] p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-bold">Current Bowler</h2>
              <Radio size={19} className="text-emerald-400" />
            </div>

            <div className="mt-5 flex items-center justify-between">
              <div>
                <p className="font-bold">
                  {bowler.name || "Not available"}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  {bowlingTeamName}
                </p>
              </div>

              <div className="text-right">
                <p className="text-2xl font-black">
                  {bowler.wickets ?? 0}/{bowler.runs ?? 0}
                </p>

                <p className="text-xs text-slate-500">
                  {formatOvers(bowler.balls || 0)} Overs
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#111d30] p-5">
            <h2 className="font-bold">Recent Deliveries</h2>

            <p className="mt-1 text-xs text-slate-500">
              Latest balls from the backend
            </p>

            <div className="mt-5 flex flex-wrap gap-2">
              {recentBalls.slice(0, 6).map((ball, index) => (
                <div
                  key={ball.seq || index}
                  className={`flex h-10 min-w-10 items-center justify-center rounded-full px-2 text-sm font-bold ${getBallColor(
                    ball.label,
                    ball.wicket,
                    ball.extras
                  )}`}
                >
                  {ball.label}
                </div>
              ))}
            </div>

            <p className="mt-5 text-sm font-bold text-emerald-400">
              {lastOverRuns} runs across the latest 6 recorded deliveries
            </p>
          </div>
        </section>

        {/* BALL BY BALL COMMENTARY */}

        <section className="mt-10 overflow-hidden rounded-2xl border border-white/10 bg-[#111d30]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-5">
            <div>
              <h2 className="font-bold">Ball-by-Ball Commentary</h2>

              <p className="mt-1 text-xs text-slate-500">
                Latest deliveries and AI-generated commentary
              </p>

              {/* AI COMMENTARY STATUS INDICATOR */}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {lastAiCommentaryAt ? (
                  <>
                    <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-400">
                      <Sparkles size={12} className="mr-1 inline" />
                      AI COMMENTARY RECEIVED
                    </span>

                    <span className="text-xs text-slate-500">
                      Last received: {lastAiCommentaryAt.toLocaleTimeString()}
                    </span>
                  </>
                ) : (
                  <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-400">
                    <Clock size={12} className="mr-1 inline" />
                    WAITING FOR AI COMMENTARY
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
              <MessageCircle size={16} />
              Live Feed
            </div>
          </div>

          <div className="divide-y divide-white/5">
            {recentBalls.map((ball, index) => {
              const aiCommentary =
                ball.aiCommentary || aiCommentaryBySeq[ball.seq];

              return (
                <div
                  key={ball.seq || index}
                  className="flex items-center gap-4 p-5"
                >
                  <span className="w-14 shrink-0 text-xs font-bold text-slate-500">
                    #{ball.seq || index + 1}
                  </span>

                  <span
                    className={`flex h-9 min-w-9 shrink-0 items-center justify-center rounded-full px-2 text-sm font-black ${getBallColor(
                      ball.label,
                      ball.wicket,
                      ball.extras
                    )}`}
                  >
                    {ball.label}
                  </span>

                  <div className="flex-1">
                    <p className="text-xs font-bold text-emerald-400">
                      Over {ball.overBall || `#${ball.seq || index + 1}`}
                    </p>

                    <p className="mt-1 text-sm text-slate-300">
                      {ball.commentary ||
                        (ball.wicket
                          ? "Wicket recorded"
                          : `${ball.runs || 0} run(s) recorded`)}
                    </p>

                    {aiCommentary && (
                      <div className="mt-3 rounded-xl border border-purple-500/20 bg-purple-500/5 p-3">
                        <div className="flex items-center gap-2">
                          <Sparkles
                            size={14}
                            className="text-purple-300"
                          />

                          <span className="text-[10px] font-black uppercase tracking-wider text-purple-300">
                            Krikbuzz AI Commentary
                          </span>
                        </div>

                        <p className="mt-2 text-sm leading-6 text-purple-100">
                          {aiCommentary}
                        </p>
                      </div>
                    )}

                    {ball.batsman && (
                      <p className="mt-1 text-xs text-slate-500">
                        Batsman: {ball.batsman}
                      </p>
                    )}

                    {ball.bowler && (
                      <p className="mt-1 text-xs text-slate-500">
                        Bowler: {ball.bowler}
                      </p>
                    )}
                  </div>

                  <span className="text-[10px] font-bold text-emerald-400">
                    LIVE
                  </span>
                </div>
              );
            })}

            {recentBalls.length === 0 && (
              <p className="p-6 text-center text-slate-500">
                Waiting for deliveries...
              </p>
            )}
          </div>

          <div className="border-t border-white/10 p-4 text-center">
            <p className="text-xs text-slate-500">
              Match data refreshes automatically. AI commentary appears when generated.
            </p>
          </div>
        </section>

        {error && (
          <p className="mt-4 text-center text-sm text-amber-400">
            Refresh warning: {error}
          </p>
        )}

        {/* FOOTER */}

        <footer className="mt-12 border-t border-white/10 py-8 text-center">
          <p className="text-sm font-black">
            KRIKBUZZ <span className="text-emerald-400">LIVE</span>
          </p>

          <p className="mt-2 text-xs text-slate-500">
            Cricket. Connected. Always.
          </p>
        </footer>
      </main>
    </div>
  );
}

export default LiveMatch;
