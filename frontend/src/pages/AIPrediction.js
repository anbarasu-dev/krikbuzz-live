
import React, { useEffect, useState } from "react";
import Navbar from "../components/Navbar";
import { API_BASE } from "../config/api";

import {
  Trophy,
  Brain,
  RefreshCw,
  Target,
  Activity,
  TrendingUp,
  AlertCircle,
  Zap,
  BarChart3
} from "lucide-react";

const MATCH_API_URL = `${API_BASE}/api/matches/live`;
const AI_API_URL = `${API_BASE}/api/ai/ask`;

function AIPrediction() {
  const [matches, setMatches] = useState([]);
  const [selectedMatch, setSelectedMatch] = useState("");
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [predicting, setPredicting] = useState(false);
  const [error, setError] = useState("");
  const [prediction, setPrediction] = useState(null);

  const token = localStorage.getItem("token");

  const fetchMatches = async () => {
    try {
      setLoadingMatches(true);
      setError("");

      const response = await fetch(MATCH_API_URL, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to fetch matches");
      }

      const liveMatches = Array.isArray(data.liveMatches)
        ? data.liveMatches
        : [];

      setMatches(liveMatches);

      if (liveMatches.length > 0) {
        setSelectedMatch(previous => {
          const exists = liveMatches.some(
            match => String(match.id) === previous
          );

          return exists ? previous : String(liveMatches[0].id);
        });
      } else {
        setSelectedMatch("");
      }

    } catch (err) {
      setError(err.message || "Failed to load matches");
    } finally {
      setLoadingMatches(false);
    }
  };

  useEffect(() => {
    fetchMatches();
  }, []);

  const getMatchName = match => {
    return (
      match.name ||
      match.matchName ||
      `${match.teams?.[0] || "Team 1"} vs ${match.teams?.[1] || "Team 2"}`
    );
  };

  const generatePrediction = async () => {
    if (!selectedMatch) {
      setError("Please select a live match first.");
      return;
    }

    try {
      setPredicting(true);
      setError("");
      setPrediction(null);

      const match = matches.find(
        item => String(item.id) === selectedMatch
      );

      const matchName = match
        ? getMatchName(match)
        : "Selected match";

      const response = await fetch(AI_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          matchId: selectedMatch,
          question: `
            Predict the likely winner of ${matchName}.

            Analyze the supplied actual match scorecard.

            Explain:
            1. Predicted winner.
            2. Current match situation.
            3. Batting performance.
            4. Bowling performance.
            5. Important match factors.
            6. Estimated winning probability for both teams,
               only if sufficient data is available.

            Never invent scores or statistics.
            If the data is insufficient, clearly explain that.
          `
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Prediction failed");
      }

      setPrediction({
        answer: data.answer,
        source: data.source,
        mode: data.mode,
        matchName
      });

    } catch (err) {
      setError(err.message || "Unable to generate prediction");
    } finally {
      setPredicting(false);
    }
  };

  const getProbability = (answer, teamName) => {
    if (!answer || !teamName) return null;

    const escapedName = teamName.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    const regex = new RegExp(
      escapedName + "[^\\d%]{0,60}(\\d{1,3})\\s*%",
      "i"
    );

    const match = answer.match(regex);

    if (!match) return null;

    const value = Number(match[1]);

    return value >= 0 && value <= 100 ? value : null;
  };

  const selectedMatchData = matches.find(
    match => String(match.id) === selectedMatch
  );

  const teams = selectedMatchData?.teams || [];

  const team1 = teams[0] || "Team 1";
  const team2 = teams[1] || "Team 2";

  const probability1 = prediction
    ? getProbability(prediction.answer, team1)
    : null;

  const probability2 = prediction
    ? getProbability(prediction.answer, team2)
    : null;

  return (
    <div className="min-h-screen bg-[#080f1c] text-white">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 py-8">

        {/* HEADER */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-3 rounded-xl bg-purple-500/20">
              <Brain className="text-purple-400" size={28} />
            </div>

            <div>
              <h1 className="text-3xl font-bold">
                AI Match Prediction
              </h1>

              <p className="text-slate-400 text-sm">
                Intelligent cricket match predictions powered by AI
              </p>
            </div>
          </div>
        </div>

        {/* MATCH SELECTOR */}
        <div className="bg-[#111c2e] border border-slate-800 rounded-2xl p-6 mb-8">

          <div className="flex items-center justify-between gap-3 mb-5">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Activity className="text-emerald-400" />
              Select Live Match
            </h2>

            <button
              onClick={fetchMatches}
              disabled={loadingMatches}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50"
              title="Refresh matches"
            >
              <RefreshCw
                size={18}
                className={loadingMatches ? "animate-spin" : ""}
              />
            </button>
          </div>

          <select
            value={selectedMatch}
            onChange={e => {
              setSelectedMatch(e.target.value);
              setPrediction(null);
              setError("");
            }}
            className="w-full bg-[#080f1c] border border-slate-700 rounded-xl p-4 outline-none focus:border-purple-500"
          >
            <option value="">Select a live match</option>

            {matches.map(match => (
              <option key={match.id} value={String(match.id)}>
                {getMatchName(match)}
              </option>
            ))}
          </select>

          {matches.length === 0 && !loadingMatches && (
            <p className="text-sm text-yellow-400 mt-3">
              No live matches currently available.
            </p>
          )}

          <button
            onClick={generatePrediction}
            disabled={!selectedMatch || predicting}
            className="mt-5 w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-purple-600 hover:bg-purple-700 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {predicting ? (
              <>
                <RefreshCw size={18} className="animate-spin" />
                Analyzing Match...
              </>
            ) : (
              <>
                <Zap size={18} />
                Generate AI Prediction
              </>
            )}
          </button>

        </div>

        {/* ERROR */}
        {error && (
          <div className="mb-6 p-4 rounded-xl border border-red-500/30 bg-red-500/10 text-red-300 flex gap-3">
            <AlertCircle size={20} />
            {error}
          </div>
        )}

        {/* LOADING */}
        {predicting && (
          <div className="bg-[#111c2e] rounded-2xl p-10 text-center mb-8">
            <Brain
              size={40}
              className="mx-auto mb-4 text-purple-400 animate-pulse"
            />

            <h3 className="text-xl font-semibold">
              Krikbuzz AI is analyzing...
            </h3>

            <p className="text-slate-400 mt-2">
              Evaluating match scorecard and team performance.
            </p>
          </div>
        )}

        {/* PREDICTION RESULT */}
        {prediction && !predicting && (
          <div className="space-y-6">

            {/* RESULT HEADER */}
            <div className="bg-gradient-to-r from-purple-900/50 to-blue-900/40 border border-purple-500/30 rounded-2xl p-6">

              <div className="flex items-center gap-3 mb-3">
                <Trophy className="text-yellow-400" size={28} />

                <h2 className="text-2xl font-bold">
                  AI Prediction Result
                </h2>
              </div>

              <p className="text-slate-300">
                {prediction.matchName}
              </p>

              <p className="text-sm text-slate-400 mt-2">
                Source: {prediction.source}
              </p>
            </div>

            {/* PROBABILITY CARDS */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

              {[team1, team2].map((team, index) => {
                const probability = index === 0
                  ? probability1
                  : probability2;

                return (
                  <div
                    key={team + index}
                    className="bg-[#111c2e] border border-slate-800 rounded-2xl p-6"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-semibold text-lg">
                        {team}
                      </h3>

                      <Target className="text-purple-400" />
                    </div>

                    {probability !== null ? (
                      <>
                        <p className="text-4xl font-bold text-emerald-400 mb-4">
                          {probability}%
                        </p>

                        <div className="w-full bg-slate-700 rounded-full h-3 overflow-hidden">
                          <div
                            className="bg-emerald-400 h-full rounded-full transition-all"
                            style={{ width: `${probability}%` }}
                          />
                        </div>

                        <p className="text-xs text-slate-400 mt-3">
                          AI estimated winning probability
                        </p>
                      </>
                    ) : (
                      <p className="text-slate-400 text-sm">
                        Probability not available from the supplied data.
                      </p>
                    )}
                  </div>
                );
              })}

            </div>

            {/* FULL AI ANALYSIS */}
            <div className="bg-[#111c2e] border border-slate-800 rounded-2xl p-6">

              <h2 className="text-xl font-bold flex items-center gap-2 mb-5">
                <BarChart3 className="text-purple-400" />
                Detailed AI Analysis
              </h2>

              <div className="text-slate-200 whitespace-pre-wrap leading-7">
                {prediction.answer}
              </div>

            </div>

            {/* DISCLAIMER */}
            <div className="flex gap-3 p-4 rounded-xl bg-yellow-500/10 border border-yellow-500/20 text-yellow-300 text-sm">
              <TrendingUp size={20} className="shrink-0" />

              AI predictions are estimates based on available match data.
              Actual match results may differ.
            </div>

          </div>
        )}

      </div>
    </div>
  );
}

export default AIPrediction;
