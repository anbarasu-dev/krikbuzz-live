
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import { API_BASE } from "../config/api";

const API_URL = `${API_BASE}/api`;

function Predictions() {
  const [matches, setMatches] = useState([]);
  const [predictions, setPredictions] = useState([]);
  const [selectedTeams, setSelectedTeams] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const token = localStorage.getItem("token");

  // =====================================
  // FETCH MATCH AND PREDICTION HISTORY
  // =====================================

  const fetchData = async () => {
    try {
      setLoading(true);
      setError("");

      const headers = {
        Authorization: `Bearer ${token}`
      };

      // Local MongoDB match and prediction history
      const [matchResponse, predictionResponse] =
        await Promise.all([
          fetch(`${API_URL}/predictions/match`, { headers }),
          fetch(`${API_URL}/predictions/my`, { headers })
        ]);

      if (
        matchResponse.status === 401 ||
        predictionResponse.status === 401
      ) {
        throw new Error("Session expired. Please login again.");
      }

      if (!matchResponse.ok || !predictionResponse.ok) {
        throw new Error("Unable to load prediction data.");
      }

      const matchData = await matchResponse.json();
      const predictionData = await predictionResponse.json();

      setMatches(
        matchData.match ? [matchData.match] : []
      );

      setPredictions(predictionData.predictions || []);

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // =====================================
  // SELECT TEAM
  // =====================================

  const handleTeamSelect = (matchId, team) => {
    setSelectedTeams(prev => ({
      ...prev,
      [matchId]: team
    }));
  };

  // =====================================
  // SUBMIT PREDICTION
  // =====================================

  const submitPrediction = async (match) => {
    const matchId = match.id;
    const predictedWinner = selectedTeams[matchId];

    if (!predictedWinner) {
      setError("Please select a team first.");
      return;
    }

    try {
      setSubmitting(matchId);
      setError("");
      setMessage("");

      const response = await fetch(`${API_URL}/predictions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          matchId,
          predictedWinner
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Prediction failed.");
      }

      setMessage(data.message);

      setSelectedTeams(prev => {
        const updated = { ...prev };
        delete updated[matchId];
        return updated;
      });

      await fetchData();

    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting("");
    }
  };

  // =====================================
  // CHECK PREDICTION HISTORY
  // =====================================

  const hasPredicted = (matchId) => {
    return predictions.some(
      prediction => prediction.matchId === matchId
    );
  };

  // =====================================
  // UI
  // =====================================

  return (
    <div className="min-h-screen bg-[#080f1c] text-white">
      <Navbar />

      <main className="mx-auto max-w-7xl px-5 py-10">

        {/* HEADER */}

        <div className="mb-10">
          <p className="text-sm font-semibold uppercase tracking-widest text-emerald-400">
            Krikbuzz Live
          </p>

          <h1 className="mt-3 text-3xl font-black md:text-5xl">
            Match Predictions
          </h1>

          <p className="mt-3 text-slate-400">
            Predict the winning team and compete with other cricket fans.
          </p>
        </div>

        {/* NAVIGATION */}

        <div className="mb-8 flex flex-wrap gap-3">
          <Link
            to="/live"
            className="rounded-xl border border-white/10 px-5 py-3 text-sm text-slate-300 hover:border-emerald-400"
          >
            Live Matches
          </Link>

          <Link
            to="/leaderboard"
            className="rounded-xl border border-white/10 px-5 py-3 text-sm text-slate-300 hover:border-emerald-400"
          >
            Leaderboard
          </Link>
        </div>

        {/* MESSAGES */}

        {message && (
          <div className="mb-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-emerald-400">
            {message}
          </div>
        )}

        {error && (
          <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-400">
            {error}
          </div>
        )}

        {/* DEMO MATCH */}

        <section>
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-2xl font-bold">
              Demo Match
            </h2>

            <button
              onClick={fetchData}
              disabled={loading}
              className="rounded-lg bg-white/10 px-4 py-2 text-sm hover:bg-white/20 disabled:opacity-50"
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <p className="py-10 text-center text-slate-400">
              Loading match...
            </p>
          ) : matches.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#111d30] p-10 text-center">
              <h3 className="text-xl font-bold">
                Demo match unavailable
              </h3>

              <p className="mt-3 text-slate-400">
                Please try refreshing the page.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {matches.map(match => {
                const matchId = match.id;
                const teams = match.teams || [];
                const completed = hasPredicted(matchId);

                const predictionOpen =
                  match.predictionsOpen === true;

                return (
                  <div
                    key={matchId}
                    className="rounded-2xl border border-white/10 bg-[#111d30] p-6 transition hover:border-emerald-500/40"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        predictionOpen
                          ? "bg-emerald-500/10 text-emerald-400"
                          : "bg-yellow-500/10 text-yellow-400"
                      }`}>
                        {predictionOpen
                          ? "PREDICTIONS OPEN"
                          : match.status === "completed"
                          ? "COMPLETED"
                          : "PREDICTIONS CLOSED"}
                      </span>

                      <span className="text-xs text-slate-500">
                        T20 DEMO
                      </span>
                    </div>

                    <h3 className="mt-5 text-lg font-bold">
                      {match.name}
                    </h3>

                    <p className="mt-2 text-sm text-slate-400">
                      {match.battingTeam
                        ? `${match.battingTeam} batting`
                        : "Match not started"}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {match.currentInnings === 2
                        ? `Target: ${match.target}`
                        : "Mumbai Indians vs Royal Challengers"}
                    </p>

                    <div className="my-6 grid grid-cols-2 gap-3">
                      {teams.map(team => (
                        <button
                          key={team}
                          disabled={
                            completed ||
                            !predictionOpen ||
                            submitting === matchId
                          }
                          onClick={() =>
                            handleTeamSelect(matchId, team)
                          }
                          className={`rounded-xl border p-4 text-sm font-bold transition ${
                            selectedTeams[matchId] === team
                              ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                              : "border-white/10 bg-[#080f1c] text-white hover:border-emerald-400"
                          } disabled:cursor-not-allowed disabled:opacity-50`}
                        >
                          {team}
                        </button>
                      ))}
                    </div>

                    {completed ? (
                      <div className="rounded-xl bg-emerald-500/10 p-3 text-center text-sm text-emerald-400">
                        Prediction already submitted
                      </div>
                    ) : predictionOpen ? (
                      <button
                        onClick={() => submitPrediction(match)}
                        disabled={
                          !selectedTeams[matchId] ||
                          submitting === matchId
                        }
                        className="w-full rounded-xl bg-emerald-500 py-3 font-bold text-[#080f1c] transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {submitting === matchId
                          ? "Submitting..."
                          : "Submit Prediction"}
                      </button>
                    ) : (
                      <div className="rounded-xl bg-yellow-500/10 p-3 text-center text-sm text-yellow-400">
                        Predictions are currently closed.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* PREDICTION HISTORY */}

        <section className="mt-14">
          <h2 className="mb-6 text-2xl font-bold">
            My Prediction History
          </h2>

          {predictions.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#111d30] p-8 text-center text-slate-400">
              You haven't submitted any predictions yet.
            </div>
          ) : (
            <div className="space-y-4">
              {predictions.map(prediction => (
                <div
                  key={prediction._id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-[#111d30] p-5 sm:flex-row sm:items-center"
                >
                  <div>
                    <h3 className="font-bold">
                      {prediction.matchName}
                    </h3>

                    <p className="mt-2 text-sm text-slate-400">
                      Your prediction: {prediction.predictedWinner}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {new Date(prediction.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <span className={`text-sm font-bold ${
                      prediction.status === "correct"
                        ? "text-emerald-400"
                        : prediction.status === "incorrect"
                        ? "text-red-400"
                        : "text-yellow-400"
                    }`}>
                      {prediction.status.toUpperCase()}
                    </span>

                    <p className="mt-2 text-sm text-slate-400">
                      {prediction.pointsEarned} points
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

      </main>
    </div>
  );
}

export default Predictions;
