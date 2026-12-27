
import React, { useEffect, useState } from "react";
import Navbar from "../components/Navbar";
import { API_BASE } from "../config/api";
import {
  Trophy,
  Medal,
  RefreshCw,
  AlertCircle,
  Crown
} from "lucide-react";

const API_URL = `${API_BASE}/api`;

function Leaderboard() {
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchLeaderboard = async () => {
    try {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("token");

      const response = await fetch(`${API_URL}/predictions/leaderboard`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load leaderboard");
      }

      setPlayers(
        data.leaderboard ||
        data.players ||
        data.users ||
        []
      );

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaderboard();

    const timer = setInterval(fetchLeaderboard, 15000);

    return () => clearInterval(timer);
  }, []);

  const getPoints = player =>
    player.points ?? player.totalPoints ?? player.score ?? 0;

  const getName = player =>
    player.name || player.username || player.fullName || "Player";

  const getWins = player =>
    player.correctPredictions ?? player.wins ?? player.predictionsWon ?? 0;

  const sortedPlayers = [...players].sort(
    (a, b) => getPoints(b) - getPoints(a)
  );

  const topThree = sortedPlayers.slice(0, 3);

  return (
    <div className="min-h-screen bg-[#080f1c] text-white">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-10">

        <div className="mb-8">
          <div className="flex items-center gap-2 text-emerald-400">
            <Trophy size={20} />
            <span className="text-xs font-bold uppercase tracking-widest">
              Krikbuzz Live
            </span>
          </div>

          <h1 className="mt-3 text-4xl font-black">
            Leaderboard
          </h1>

          <p className="mt-2 text-slate-400">
            Compete with fans and become the prediction champion.
          </p>
        </div>

        <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-[#111d30] p-5">
            <Trophy className="text-yellow-400" />
            <p className="mt-3 text-2xl font-black">
              {players.length}
            </p>
            <p className="text-xs text-slate-400">Total Players</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#111d30] p-5">
            <Crown className="text-emerald-400" />
            <p className="mt-3 text-2xl font-black">
              {sortedPlayers.length ? getPoints(sortedPlayers[0]) : 0}
            </p>
            <p className="text-xs text-slate-400">Top Points</p>
          </div>

          <div className="col-span-2 rounded-2xl border border-white/10 bg-[#111d30] p-5 md:col-span-1">
            <Medal className="text-blue-400" />
            <p className="mt-3 text-2xl font-black">
              {topThree.length}
            </p>
            <p className="text-xs text-slate-400">Top Ranked Players</p>
          </div>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-white/10 bg-[#111d30] p-10 text-center">
            <RefreshCw className="mx-auto animate-spin text-emerald-400" />
            <p className="mt-3 text-slate-400">Loading leaderboard...</p>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-500/20 bg-[#111d30] p-8 text-center">
            <AlertCircle className="mx-auto text-red-400" />
            <p className="mt-3 text-red-300">{error}</p>
            <button
              onClick={fetchLeaderboard}
              className="mt-4 rounded-lg bg-emerald-500 px-5 py-2 font-bold text-slate-950"
            >
              Try Again
            </button>
          </div>
        ) : sortedPlayers.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#111d30] p-10 text-center">
            <Trophy className="mx-auto text-slate-500" size={35} />
            <p className="mt-4 font-bold">No leaderboard data yet</p>
            <p className="mt-2 text-sm text-slate-400">
              Play prediction games to appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#111d30]">

            <div className="flex items-center justify-between border-b border-white/10 p-5">
              <h2 className="font-bold">Player Rankings</h2>
              <button
                onClick={fetchLeaderboard}
                className="flex items-center gap-2 text-xs font-bold text-emerald-400"
              >
                <RefreshCw size={15} />
                Refresh
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left">
                <thead className="bg-white/5 text-xs text-slate-500">
                  <tr>
                    <th className="p-4">RANK</th>
                    <th className="p-4">PLAYER</th>
                    <th className="p-4">POINTS</th>
                    <th className="p-4">PREDICTION WINS</th>
                  </tr>
                </thead>

                <tbody>
                  {sortedPlayers.map((player, index) => (
                    <tr
                      key={player._id || player.id || index}
                      className="border-t border-white/5 hover:bg-white/5"
                    >
                      <td className="p-4 font-black">
                        {index === 0 ? (
                          <Crown className="text-yellow-400" />
                        ) : index === 1 ? (
                          <Medal className="text-slate-300" />
                        ) : index === 2 ? (
                          <Medal className="text-amber-600" />
                        ) : (
                          `#${index + 1}`
                        )}
                      </td>

                      <td className="p-4 font-bold">
                        {getName(player)}
                      </td>

                      <td className="p-4 font-black text-emerald-400">
                        {getPoints(player)}
                      </td>

                      <td className="p-4 text-slate-300">
                        {getWins(player)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

          </div>
        )}

      </main>
    </div>
  );
}

export default Leaderboard;
