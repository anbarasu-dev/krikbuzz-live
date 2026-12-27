
import React, { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from "recharts";
import {
  Activity,
  BarChart3,
  RefreshCw,
  Trophy,
  Target,
  Users,
  AlertCircle
} from "lucide-react";
import { Link } from "react-router-dom";
import { API_BASE } from "../config/api";

const API_URL = `${API_BASE}/api/analytics/demo`;

function StatCard({ title, value, subtitle, icon: Icon }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{title}</p>
        <Icon size={21} className="text-emerald-400" />
      </div>
      <h2 className="mt-3 text-3xl font-bold text-white">{value}</h2>
      <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
    </div>
  );
}

function Analytics() {
  const [analytics, setAnalytics] = useState(null);
  const [selectedInnings, setSelectedInnings] = useState("1");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchAnalytics = async (showRefresh = false) => {
    try {
      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const token = localStorage.getItem("token");

      if (!token) {
        setError("Please log in to view match analytics.");
        return;
      }

      const response = await fetch(API_URL, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load analytics");
      }

      setAnalytics(result);

      if (
        result.innings?.length > 0 &&
        !result.innings.some(
          item => String(item.innings) === selectedInnings
        )
      ) {
        setSelectedInnings(String(result.innings[0].innings));
      }
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
    // Load on page entry; refresh manually to avoid unnecessary requests.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const inningsData = useMemo(() => {
    return analytics?.innings?.find(
      item => String(item.innings) === selectedInnings
    ) || analytics?.innings?.[0] || null;
  }, [analytics, selectedInnings]);

  const scoreProgression = useMemo(() => {
    const points = inningsData?.runRateProgression || [];

    if (points.length <= 120) {
      return points;
    }

    const step = Math.ceil(points.length / 120);

    return points.filter(
      (point, index) =>
        index % step === 0 || index === points.length - 1
    );
  }, [inningsData]);

  const runRate = inningsData && inningsData.totalBalls > 0
    ? (
        inningsData.totalRuns /
        (inningsData.totalBalls / 6)
      ).toFixed(2)
    : "0.00";

  if (loading) {
    return (
      <div className="min-h-screen bg-[#080f1c] flex items-center justify-center text-white">
        <div className="text-center">
          <RefreshCw className="mx-auto mb-3 animate-spin text-emerald-400" size={32} />
          <p className="text-slate-300">Loading match analytics...</p>
        </div>
      </div>
    );
  }

  if (error && !analytics) {
    return (
      <div className="min-h-screen bg-[#080f1c] p-6 text-white">
        <div className="mx-auto mt-20 max-w-lg rounded-xl border border-red-900 bg-slate-900 p-6 text-center">
          <AlertCircle className="mx-auto mb-3 text-red-400" size={35} />
          <h2 className="text-xl font-bold">Analytics unavailable</h2>
          <p className="mt-3 text-sm text-slate-400">{error}</p>
          <button
            onClick={() => fetchAnalytics()}
            className="mt-5 rounded-lg bg-emerald-500 px-5 py-2 font-semibold text-slate-950"
          >
            Try again
          </button>
          <div className="mt-4">
            <Link to="/live" className="text-sm text-emerald-400">
              Back to Live Match
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!inningsData) {
    return (
      <div className="min-h-screen bg-[#080f1c] p-8 text-white">
        <h2 className="text-2xl font-bold">No analytics available</h2>
        <p className="mt-2 text-slate-400">
          No ball events are available for this match yet.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#080f1c] px-4 py-6 text-white sm:px-6 lg:px-10">
      <div className="mx-auto max-w-7xl">

        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link to="/live" className="text-sm text-emerald-400 hover:text-emerald-300">
              ← Back to Live Match
            </Link>

            <div className="mt-4 flex items-center gap-3">
              <div className="rounded-xl bg-emerald-500/10 p-3">
                <BarChart3 className="text-emerald-400" size={28} />
              </div>
              <div>
                <h1 className="text-2xl font-bold sm:text-3xl">
                  Match Analytics
                </h1>
                <p className="mt-1 text-sm text-slate-400">
                  Krikbuzz Live · Match ID: {analytics.matchId}
                </p>
              </div>
            </div>
          </div>

          <button
            onClick={() => fetchAnalytics(true)}
            disabled={refreshing}
            className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        {error && (
          <div className="mb-5 rounded-lg border border-red-900 bg-red-950/40 p-3 text-sm text-red-300">
            {error}
          </div>
        )}

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div>
            <p className="font-semibold">Select innings</p>
            <p className="text-xs text-slate-400">
              View individual innings performance
            </p>
          </div>

          <select
            value={selectedInnings}
            onChange={event => setSelectedInnings(event.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-white outline-none"
          >
            {analytics.innings.map(item => (
              <option key={item.innings} value={String(item.innings)}>
                Innings {item.innings} – {item.battingTeam}
              </option>
            ))}
          </select>
        </div>

        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Score"
            value={`${inningsData.totalRuns}/${inningsData.totalWickets}`}
            subtitle={inningsData.battingTeam}
            icon={Trophy}
          />
          <StatCard
            title="Run Rate"
            value={runRate}
            subtitle="Runs per six recorded deliveries"
            icon={Activity}
          />
          <StatCard
            title="Recorded Events"
            value={inningsData.totalBalls}
            subtitle="Stored ball-event records"
            icon={BarChart3}
          />
          <StatCard
            title="Wickets"
            value={inningsData.totalWickets}
            subtitle="Recorded wicket events"
            icon={Target}
          />
        </div>

        <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">

          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <h2 className="mb-1 text-lg font-bold">Runs Per Over</h2>
            <p className="mb-5 text-xs text-slate-400">
              Total runs recorded in each over
            </p>

            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={inningsData.runsPerOver || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis
                    dataKey="over"
                    stroke="#94a3b8"
                    tick={{ fontSize: 12 }}
                    label={{
                      value: "Over",
                      position: "insideBottom",
                      offset: -5,
                      fill: "#94a3b8"
                    }}
                  />
                  <YAxis stroke="#94a3b8" />
                  <Tooltip
                    contentStyle={{
                      background: "#0f172a",
                      border: "1px solid #334155",
                      borderRadius: "8px",
                      color: "#fff"
                    }}
                  />
                  <Bar
                    dataKey="runs"
                    name="Runs"
                    fill="#10b981"
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <h2 className="mb-1 text-lg font-bold">Score Progression</h2>
            <p className="mb-5 text-xs text-slate-400">
              Recorded score after each event
            </p>

            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={scoreProgression}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis
                    dataKey="over"
                    stroke="#94a3b8"
                    tick={{ fontSize: 12 }}
                    label={{
                      value: "Overs",
                      position: "insideBottom",
                      offset: -5,
                      fill: "#94a3b8"
                    }}
                  />
                  <YAxis stroke="#94a3b8" />
                  <Tooltip
                    contentStyle={{
                      background: "#0f172a",
                      border: "1px solid #334155",
                      borderRadius: "8px",
                      color: "#fff"
                    }}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="score"
                    name="Score"
                    stroke="#34d399"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="mb-6 rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h2 className="mb-1 text-lg font-bold">Wicket Timeline</h2>
          <p className="mb-5 text-xs text-slate-400">
            Recorded wickets and match situations
          </p>

          {inningsData.wicketTimeline?.length > 0 ? (
            <div className="space-y-3">
              {inningsData.wicketTimeline.map((wicket, index) => (
                <div
                  key={`${wicket.seq}-${index}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-red-500/10 p-2 text-red-400">
                      <Target size={19} />
                    </div>
                    <div>
                      <p className="font-semibold">
                        {wicket.batsman}
                      </p>
                      <p className="text-xs text-slate-400">
                        {wicket.wicketType} · Over {wicket.over}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="font-bold text-red-400">
                      {wicket.score}/{wicket.wickets}
                    </p>
                    <p className="text-xs text-slate-500">
                      Sequence {wicket.seq}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400">
              No wickets recorded in this innings.
            </p>
          )}
        </div>

        <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">

          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
            <div className="flex items-center gap-2 border-b border-slate-800 p-5">
              <Users className="text-emerald-400" size={21} />
              <h2 className="text-lg font-bold">Batting Performance</h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-950 text-xs uppercase text-slate-400">
                  <tr>
                    <th className="p-4">Batsman</th>
                    <th className="p-4">Runs</th>
                    <th className="p-4">Balls</th>
                    <th className="p-4">4s</th>
                    <th className="p-4">6s</th>
                    <th className="p-4">SR</th>
                  </tr>
                </thead>
                <tbody>
                  {(inningsData.batsmen || [])
                    .slice()
                    .sort((a, b) => b.runs - a.runs)
                    .map((player, index) => (
                      <tr key={`${player.name}-${index}`} className="border-t border-slate-800">
                        <td className="p-4 font-medium">{player.name}</td>
                        <td className="p-4 font-bold text-emerald-400">{player.runs}</td>
                        <td className="p-4">{player.deliveries}</td>
                        <td className="p-4">{player.fours}</td>
                        <td className="p-4">{player.sixes}</td>
                        <td className="p-4">{player.strikeRate}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
            <div className="flex items-center gap-2 border-b border-slate-800 p-5">
              <Activity className="text-sky-400" size={21} />
              <h2 className="text-lg font-bold">Bowling Performance</h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-950 text-xs uppercase text-slate-400">
                  <tr>
                    <th className="p-4">Bowler</th>
                    <th className="p-4">Runs on recorded deliveries</th>
                    <th className="p-4">Events</th>
                    <th className="p-4">Wickets</th>
                  </tr>
                </thead>
                <tbody>
                  {(inningsData.bowlers || [])
                    .slice()
                    .sort((a, b) => b.wickets - a.wickets)
                    .map((player, index) => (
                      <tr key={`${player.name}-${index}`} className="border-t border-slate-800">
                        <td className="p-4 font-medium">{player.name}</td>
                        <td className="p-4">{player.runsOnDeliveries}</td>
                        <td className="p-4">{player.deliveries}</td>
                        <td className="p-4 font-bold text-sky-400">{player.wickets}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>

        </div>

        <p className="pb-6 text-center text-xs text-slate-500">
          Analytics calculated from stored ball events. Delivery counts are not necessarily legal-ball counts; bowling runs are recorded delivery runs, not official conceded runs.
        </p>

      </div>
    </div>
  );
}

export default Analytics;
