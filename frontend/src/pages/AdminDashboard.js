
import React, { useCallback, useEffect, useState } from "react";
import { API_BASE } from "../config/api";

import {
  LayoutDashboard,
  Users,
  Trophy,
  MessageSquare,
  RefreshCw,
  Search,
  Trash2,
  Shield,
  Activity,
  CalendarDays,
  AlertCircle,
  ChevronLeft,
  ChevronRight
} from "lucide-react";

const API = `${API_BASE}/api/admin`;

const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState("overview");
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [matches, setMatches] = useState([]);
  const [messages, setMessages] = useState([]);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    totalPages: 1,
    totalUsers: 0,
    totalMessages: 0
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const token = localStorage.getItem("token");

  const apiRequest = async (endpoint, options = {}) => {
    const response = await fetch(`${API}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...options.headers
      }
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Request failed");
    }

    return data;
  };

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const data = await apiRequest("/dashboard");
      setStats(data.stats);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const query = new URLSearchParams({
        page: String(page),
        limit: "10",
        search
      });

      const data = await apiRequest(`/users?${query}`);

      setUsers(data.users || []);
      setPagination(data.pagination || {});
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  const loadMatches = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const data = await apiRequest("/matches");
      setMatches(data.matches || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMessages = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const query = new URLSearchParams({
        page: String(page),
        limit: "10"
      });

      const data = await apiRequest(`/messages?${query}`);

      setMessages(data.messages || []);
      setPagination(data.pagination || {});
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    if (activeTab === "overview") loadDashboard();
    if (activeTab === "users") loadUsers();
    if (activeTab === "matches") loadMatches();
    if (activeTab === "messages") loadMessages();
  }, [
    activeTab,
    loadDashboard,
    loadUsers,
    loadMatches,
    loadMessages
  ]);

  const changeTab = (tab) => {
    setActiveTab(tab);
    setPage(1);
    setSearch("");
    setError("");
    setNotice("");
  };

  const updateRole = async (userId, role) => {
    if (!window.confirm(`Change this user's role to ${role}?`)) return;

    try {
      setNotice("");
      await apiRequest(`/users/${userId}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role })
      });

      setNotice("User role updated successfully.");
      await loadUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteMessage = async (messageId) => {
    if (!window.confirm("Delete this chat message permanently?")) return;

    try {
      setNotice("");
      await apiRequest(`/messages/${messageId}`, {
        method: "DELETE"
      });

      setMessages((previous) =>
        previous.filter((message) => message._id !== messageId)
      );

      setNotice("Chat message deleted successfully.");
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  };

  const StatCard = ({ title, value, icon: Icon }) => (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
      <div className="flex justify-between items-center">
        <div>
          <p className="text-slate-400 text-sm">{title}</p>
          <h2 className="text-3xl font-bold text-white mt-2">
            {value ?? 0}
          </h2>
        </div>
        <div className="bg-blue-500/10 p-3 rounded-xl">
          <Icon className="text-blue-400" size={25} />
        </div>
      </div>
    </div>
  );

  const navItems = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "users", label: "Users", icon: Users },
    { id: "matches", label: "Matches", icon: Trophy },
    { id: "messages", label: "Chat Moderation", icon: MessageSquare }
  ];

  const formatDate = (date) => {
    if (!date) return "—";
    return new Date(date).toLocaleString();
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="bg-slate-900 border-b border-slate-800 px-5 py-4">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 p-2 rounded-xl">
              <Shield size={23} />
            </div>
            <div>
              <h1 className="text-xl font-bold">Krikbuzz Admin</h1>
              <p className="text-xs text-slate-400">Control Center</p>
            </div>
          </div>

          <button
            onClick={() => {
              if (activeTab === "overview") loadDashboard();
              if (activeTab === "users") loadUsers();
              if (activeTab === "matches") loadMatches();
              if (activeTab === "messages") loadMessages();
            }}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 px-4 py-2 rounded-lg text-sm"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-5">
        <div className="flex flex-wrap gap-2 mb-7">
          {navItems.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                onClick={() => changeTab(item.id)}
                className={`flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-medium transition ${
                  activeTab === item.id
                    ? "bg-blue-600 text-white"
                    : "bg-slate-900 text-slate-400 hover:text-white"
                }`}
              >
                <Icon size={18} />
                {item.label}
              </button>
            );
          })}
        </div>

        {error && (
          <div className="mb-5 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 flex gap-2">
            <AlertCircle size={19} />
            {error}
          </div>
        )}

        {notice && (
          <div className="mb-5 p-4 rounded-xl bg-green-500/10 border border-green-500/30 text-green-300">
            {notice}
          </div>
        )}

        {loading && (
          <p className="text-slate-400 mb-4">Loading data...</p>
        )}

        {activeTab === "overview" && (
          <section>
            <div className="mb-6">
              <h2 className="text-2xl font-bold">Dashboard Overview</h2>
              <p className="text-slate-400 text-sm mt-1">
                Monitor your Krikbuzz platform.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard title="Total Users" value={stats?.totalUsers} icon={Users} />
              <StatCard title="Total Matches" value={stats?.totalMatches} icon={Trophy} />
              <StatCard title="Live Matches" value={stats?.liveMatches} icon={Activity} />
              <StatCard title="Upcoming Matches" value={stats?.upcomingMatches} icon={CalendarDays} />
              <StatCard title="Completed Matches" value={stats?.completedMatches} icon={Trophy} />
              <StatCard title="Total Predictions" value={stats?.totalPredictions} icon={Activity} />
              <StatCard title="Pending Predictions" value={stats?.pendingPredictions} icon={AlertCircle} />
              <StatCard title="Chat Messages" value={stats?.totalChatMessages} icon={MessageSquare} />
            </div>
          </section>
        )}

        {activeTab === "users" && (
          <section>
            <div className="flex flex-wrap justify-between gap-3 mb-5">
              <div>
                <h2 className="text-2xl font-bold">User Management</h2>
                <p className="text-slate-400 text-sm">
                  Manage user accounts and permissions.
                </p>
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-3 text-slate-500" size={18} />
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search name or email..."
                  className="bg-slate-900 border border-slate-700 rounded-xl pl-10 pr-4 py-2.5 outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="overflow-x-auto bg-slate-900 rounded-2xl border border-slate-800">
              <table className="w-full text-sm text-left">
                <thead className="text-slate-400 bg-slate-800">
                  <tr>
                    <th className="p-4">Name</th>
                    <th className="p-4">Email</th>
                    <th className="p-4">Role</th>
                    <th className="p-4">Points</th>
                    <th className="p-4">Joined</th>
                    <th className="p-4">Change Role</th>
                  </tr>
                </thead>

                <tbody>
                  {users.map((user) => (
                    <tr key={user._id} className="border-t border-slate-800">
                      <td className="p-4 font-medium">{user.name}</td>
                      <td className="p-4 text-slate-400">{user.email}</td>
                      <td className="p-4">
                        <span className="bg-blue-500/10 text-blue-300 px-2 py-1 rounded-lg">
                          {user.role}
                        </span>
                      </td>
                      <td className="p-4">{user.points ?? 0}</td>
                      <td className="p-4 text-slate-400">
                        {formatDate(user.createdAt)}
                      </td>
                      <td className="p-4">
                        <select
                          value={user.role}
                          onChange={(e) => updateRole(user._id, e.target.value)}
                          className="bg-slate-800 border border-slate-700 rounded-lg p-2"
                        >
                          <option value="fan">Fan</option>
                          <option value="user">User</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                    </tr>
                  ))}

                  {!users.length && !loading && (
                    <tr>
                      <td colSpan="6" className="p-8 text-center text-slate-400">
                        No users found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-between items-center mt-4">
              <span className="text-sm text-slate-400">
                Total users: {pagination.totalUsers ?? 0}
              </span>
              <div className="flex gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="p-2 rounded-lg bg-slate-800 disabled:opacity-30"
                >
                  <ChevronLeft size={18} />
                </button>
                <span className="px-3 py-2 text-sm">
                  {page} / {pagination.totalPages || 1}
                </span>
                <button
                  disabled={page >= (pagination.totalPages || 1)}
                  onClick={() => setPage((p) => p + 1)}
                  className="p-2 rounded-lg bg-slate-800 disabled:opacity-30"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          </section>
        )}

        {activeTab === "matches" && (
          <section>
            <h2 className="text-2xl font-bold mb-5">Match Management</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {matches.map((match) => (
                <div
                  key={match._id}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-5"
                >
                  <div className="flex justify-between items-center mb-4">
                    <span className="text-xs uppercase text-slate-400">
                      {match.format || "Cricket"}
                    </span>
                    <span className="text-xs bg-blue-500/10 text-blue-300 px-3 py-1 rounded-full">
                      {match.status}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold">
                    {match.team1?.name || "Team 1"}
                  </h3>
                  <p className="text-slate-400 text-sm my-2">VS</p>
                  <h3 className="text-lg font-bold">
                    {match.team2?.name || "Team 2"}
                  </h3>

                  <p className="text-xs text-slate-500 mt-4">
                    Match ID: {match.matchId}
                  </p>
                </div>
              ))}

              {!matches.length && !loading && (
                <p className="text-slate-400">No matches found.</p>
              )}
            </div>
          </section>
        )}

        {activeTab === "messages" && (
          <section>
            <h2 className="text-2xl font-bold mb-5">Chat Moderation</h2>

            <div className="space-y-3">
              {messages.map((message) => (
                <div
                  key={message._id}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-4"
                >
                  <div className="flex justify-between gap-3">
                    <div>
                      <p className="font-semibold">
                        {message.senderName || message.user?.name || "Unknown"}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        {formatDate(message.createdAt)}
                      </p>
                    </div>

                    <button
                      onClick={() => deleteMessage(message._id)}
                      className="text-red-400 hover:text-red-300 p-2"
                      title="Delete message"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>

                  <p className="text-slate-300 mt-3 break-words">
                    {message.text}
                  </p>

                  {message.isEdited && (
                    <span className="text-xs text-slate-500 mt-2 inline-block">
                      Edited
                    </span>
                  )}
                </div>
              ))}

              {!messages.length && !loading && (
                <p className="text-slate-400">No chat messages found.</p>
              )}
            </div>

            <div className="flex justify-between items-center mt-5">
              <span className="text-sm text-slate-400">
                Total messages: {pagination.totalMessages ?? 0}
              </span>
              <div className="flex gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="p-2 rounded-lg bg-slate-800 disabled:opacity-30"
                >
                  <ChevronLeft size={18} />
                </button>
                <span className="px-3 py-2 text-sm">
                  {page} / {pagination.totalPages || 1}
                </span>
                <button
                  disabled={page >= (pagination.totalPages || 1)}
                  onClick={() => setPage((p) => p + 1)}
                  className="p-2 rounded-lg bg-slate-800 disabled:opacity-30"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
};

export default AdminDashboard;
