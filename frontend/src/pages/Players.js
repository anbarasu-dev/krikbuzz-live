
import React, { useEffect, useState } from "react";
import { API_BASE } from "../config/api";
import {
  Search,
  Users,
  Trophy,
  Activity,
  Target,
  TrendingUp,
  RefreshCw,
  AlertCircle,
  X,
  BarChart3,
  UserRound
} from "lucide-react";

const API_URL = `${API_BASE}/api/players`;

// Supports different photo field names from the backend API.
function PlayerAvatar({ player, size = "large" }) {
  const [imageFailed, setImageFailed] = useState(false);

  const photoUrl =
    player?.photoUrl ||
    player?.imageUrl ||
    player?.playerImg ||
    player?.image ||
    player?.photo ||
    "";

  useEffect(() => {
    setImageFailed(false);
  }, [photoUrl]);

  const sizeClass =
    size === "profile"
      ? "w-24 h-24 text-3xl"
      : "w-14 h-14 text-xl";

  if (photoUrl && !imageFailed) {
    return (
      <img
        src={photoUrl}
        alt={player?.name || "Cricket player"}
        onError={() => setImageFailed(true)}
        className={`${sizeClass} rounded-full object-cover border-2 border-blue-500/40 bg-gray-800`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-gradient-to-br from-blue-600/40 to-green-500/20 border border-blue-500/40 text-blue-300 flex flex-col items-center justify-center shrink-0`}
    >
      <UserRound size={size === "profile" ? 36 : 25} />
      <span className="text-xs font-bold">
        {player?.name?.charAt(0)?.toUpperCase() || "P"}
      </span>
    </div>
  );
}

function Players() {
  const [players, setPlayers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [comparePlayers, setComparePlayers] = useState([]);

  const fetchPlayers = async () => {
    try {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Please login to view player statistics.");
      }

      const response = await fetch(API_URL, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to fetch players");
      }

      setPlayers(data.players || []);
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlayers();
  }, []);

  const filteredPlayers = players.filter((player) =>
    player.name?.toLowerCase().includes(search.toLowerCase())
  );

  const formatNumber = (value) => {
    return Number(value || 0).toFixed(2);
  };

  const toggleCompare = (player) => {
    const exists = comparePlayers.some(
      (item) => item.id === player.id
    );

    if (exists) {
      setComparePlayers(
        comparePlayers.filter((item) => item.id !== player.id)
      );
      return;
    }

    if (comparePlayers.length >= 2) {
      alert("You can compare only 2 players.");
      return;
    }

    setComparePlayers([...comparePlayers, player]);
  };

  const StatCard = ({ icon: Icon, title, value, color }) => (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
      <div
        className={`w-11 h-11 rounded-xl flex items-center justify-center ${color}`}
      >
        <Icon size={22} />
      </div>

      <p className="text-gray-400 text-sm mt-4">{title}</p>

      <h2 className="text-2xl font-bold text-white mt-1">
        {value ?? 0}
      </h2>
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center text-white">
        <RefreshCw className="animate-spin mr-3" />
        Loading player statistics...
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center text-white p-6">
        <AlertCircle size={45} className="text-red-400 mb-4" />

        <h2 className="text-xl font-bold">
          Unable to load players
        </h2>

        <p className="text-gray-400 mt-2 text-center">
          {error}
        </p>

        <button
          onClick={fetchPlayers}
          className="mt-5 bg-blue-600 hover:bg-blue-700 px-6 py-3 rounded-xl"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white p-4 md:p-8">
      <div className="max-w-7xl mx-auto">

        {/* HEADER */}

        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 text-blue-400 mb-2">
              <Activity size={20} />
              <span className="text-sm font-semibold">
                KRIKBUZZ ANALYTICS
              </span>
            </div>

            <h1 className="text-3xl md:text-4xl font-bold">
              Player Performance
            </h1>

            <p className="text-gray-400 mt-2">
              Cricket player statistics and performance insights
            </p>
          </div>

          <button
            onClick={fetchPlayers}
            className="flex items-center justify-center gap-2 bg-gray-800 hover:bg-gray-700 px-5 py-3 rounded-xl"
          >
            <RefreshCw size={18} />
            Refresh
          </button>
        </div>

        {/* OVERVIEW */}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard
            icon={Users}
            title="Total Players"
            value={players.length}
            color="bg-blue-500/20 text-blue-400"
          />

          <StatCard
            icon={Trophy}
            title="Total Runs"
            value={players.reduce(
              (sum, player) => sum + Number(player.runs || 0),
              0
            )}
            color="bg-yellow-500/20 text-yellow-400"
          />

          <StatCard
            icon={Target}
            title="Total Wickets"
            value={players.reduce(
              (sum, player) => sum + Number(player.wickets || 0),
              0
            )}
            color="bg-red-500/20 text-red-400"
          />

          <StatCard
            icon={TrendingUp}
            title="Total Boundaries"
            value={players.reduce(
              (sum, player) =>
                sum +
                Number(player.fours || 0) +
                Number(player.sixes || 0),
              0
            )}
            color="bg-green-500/20 text-green-400"
          />
        </div>

        {/* SEARCH */}

        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 mb-6">
          <div className="flex items-center gap-3 bg-gray-800 rounded-xl px-4">
            <Search className="text-gray-400" />

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search player by name..."
              className="w-full bg-transparent outline-none py-4 text-white placeholder-gray-500"
            />
          </div>
        </div>

        {/* PLAYER LIST */}

        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold">
            Player Statistics
          </h2>

          <span className="text-sm text-gray-400">
            {filteredPlayers.length} players
          </span>
        </div>

        {filteredPlayers.length === 0 ? (
          <div className="bg-gray-900 rounded-2xl p-10 text-center text-gray-400">
            No players found.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredPlayers.map((player) => (
              <div
                key={player.id}
                className="bg-gray-900 border border-gray-800 hover:border-blue-500/50 rounded-2xl p-5 transition"
              >
                <div className="flex items-center gap-4 mb-5">
                  <PlayerAvatar player={player} />

                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-lg truncate">
                      {player.name}
                    </h3>

                    <p className="text-gray-400 text-sm">
                      Player ID: {player.id}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-gray-800 rounded-xl p-3">
                    <p className="text-gray-400 text-xs">Runs</p>
                    <p className="text-xl font-bold text-yellow-400">
                      {player.runs ?? 0}
                    </p>
                  </div>

                  <div className="bg-gray-800 rounded-xl p-3">
                    <p className="text-gray-400 text-xs">Wickets</p>
                    <p className="text-xl font-bold text-red-400">
                      {player.wickets ?? 0}
                    </p>
                  </div>

                  <div className="bg-gray-800 rounded-xl p-3">
                    <p className="text-gray-400 text-xs">Strike Rate</p>
                    <p className="text-lg font-bold">
                      {formatNumber(player.strikeRate)}
                    </p>
                  </div>

                  <div className="bg-gray-800 rounded-xl p-3">
                    <p className="text-gray-400 text-xs">Economy</p>
                    <p className="text-lg font-bold">
                      {formatNumber(player.economy)}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2 mt-5">
                  <button
                    onClick={() => setSelectedPlayer(player)}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 rounded-xl py-3 font-semibold"
                  >
                    View Profile
                  </button>

                  <button
                    onClick={() => toggleCompare(player)}
                    className={`px-4 rounded-xl font-semibold ${
                      comparePlayers.some(
                        (item) => item.id === player.id
                      )
                        ? "bg-green-600"
                        : "bg-gray-700 hover:bg-gray-600"
                    }`}
                  >
                    {comparePlayers.some(
                      (item) => item.id === player.id
                    )
                      ? "Added"
                      : "Compare"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* PLAYER COMPARISON */}

        {comparePlayers.length > 0 && (
          <div className="mt-10 bg-gray-900 border border-gray-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <BarChart3 className="text-blue-400" />
                Player Comparison
              </h2>

              <button
                onClick={() => setComparePlayers([])}
                className="text-gray-400 hover:text-white"
              >
                <X />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {comparePlayers.map((player) => (
                <div
                  key={player.id}
                  className="bg-gray-800 rounded-xl p-5"
                >
                  <div className="flex items-center gap-3 mb-4">
                    <PlayerAvatar player={player} />
                    <h3 className="font-bold text-lg">
                      {player.name}
                    </h3>
                  </div>

                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Runs</span>
                      <strong>{player.runs ?? 0}</strong>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-gray-400">Batting Average</span>
                      <strong>{formatNumber(player.battingAverage)}</strong>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-gray-400">Strike Rate</span>
                      <strong>{formatNumber(player.strikeRate)}</strong>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-gray-400">Wickets</span>
                      <strong>{player.wickets ?? 0}</strong>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-gray-400">Economy</span>
                      <strong>{formatNumber(player.economy)}</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PLAYER PROFILE MODAL */}

        {selectedPlayer && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <div className="bg-gray-900 border border-gray-700 rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold">
                  Player Profile
                </h2>

                <button
                  onClick={() => setSelectedPlayer(null)}
                  className="text-gray-400 hover:text-white"
                >
                  <X />
                </button>
              </div>

              <div className="text-center mb-6">
                <div className="flex justify-center">
                  <PlayerAvatar
                    player={selectedPlayer}
                    size="profile"
                  />
                </div>

                <h3 className="text-xl font-bold mt-3">
                  {selectedPlayer.name}
                </h3>

                <p className="text-gray-400 text-sm">
                  Player ID: {selectedPlayer.id}
                </p>
              </div>

              <h3 className="font-bold text-blue-400 mb-3">
                Batting Statistics
              </h3>

              <div className="grid grid-cols-2 gap-3 mb-6">
                <StatCard
                  icon={TrendingUp}
                  title="Runs"
                  value={selectedPlayer.runs}
                  color="bg-yellow-500/20 text-yellow-400"
                />

                <StatCard
                  icon={Activity}
                  title="Average"
                  value={formatNumber(selectedPlayer.battingAverage)}
                  color="bg-blue-500/20 text-blue-400"
                />

                <StatCard
                  icon={Target}
                  title="Strike Rate"
                  value={formatNumber(selectedPlayer.strikeRate)}
                  color="bg-green-500/20 text-green-400"
                />

                <StatCard
                  icon={Trophy}
                  title="Fours / Sixes"
                  value={`${selectedPlayer.fours ?? 0} / ${selectedPlayer.sixes ?? 0}`}
                  color="bg-purple-500/20 text-purple-400"
                />
              </div>

              <h3 className="font-bold text-red-400 mb-3">
                Bowling Statistics
              </h3>

              <div className="grid grid-cols-2 gap-3">
                <StatCard
                  icon={Target}
                  title="Wickets"
                  value={selectedPlayer.wickets}
                  color="bg-red-500/20 text-red-400"
                />

                <StatCard
                  icon={Activity}
                  title="Economy"
                  value={formatNumber(selectedPlayer.economy)}
                  color="bg-orange-500/20 text-orange-400"
                />

                <StatCard
                  icon={TrendingUp}
                  title="Bowling Runs"
                  value={selectedPlayer.bowlingRuns}
                  color="bg-blue-500/20 text-blue-400"
                />

                <StatCard
                  icon={BarChart3}
                  title="Overs"
                  value={selectedPlayer.bowlingOvers}
                  color="bg-purple-500/20 text-purple-400"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Players;
