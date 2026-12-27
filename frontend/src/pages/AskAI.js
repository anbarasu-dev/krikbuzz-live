
import React, { useState, useRef, useEffect } from "react";
import Navbar from "../components/Navbar";
import { API_BASE } from "../config/api";

import {
  Send,
  Bot,
  User,
  Sparkles,
  Trash2,
  Trophy,
  Activity,
  Target,
  Zap,
  RefreshCw,
  Radio,
  BarChart3
} from "lucide-react";

const API_URL = `${API_BASE}/api/ai/ask`;
const MATCH_API_URL = `${API_BASE}/api/matches/live`;

const suggestions = [
  {
    icon: Trophy,
    title: "Cricket Rules",
    question: "Explain the LBW rule in cricket with examples."
  },
  {
    icon: Activity,
    title: "Match Analysis",
    question: "How do you analyze a cricket match?"
  },
  {
    icon: Target,
    title: "Batting Tips",
    question: "Give me five tips to improve batting."
  },
  {
    icon: Zap,
    title: "Bowling Tips",
    question: "Explain different types of bowling in cricket."
  }
];

function AskAI() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [matches, setMatches] = useState([]);
  const [selectedMatch, setSelectedMatch] = useState("");
  const [matchesLoading, setMatchesLoading] = useState(false);
  const [matchError, setMatchError] = useState("");

  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  // Get authentication token
  const getToken = () => localStorage.getItem("token");

  // Fetch live matches
  const fetchLiveMatches = async () => {
    setMatchesLoading(true);
    setMatchError("");

    try {
      const response = await fetch(MATCH_API_URL, {
        headers: {
          Authorization: `Bearer ${getToken()}`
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

      // Keep selection if it still exists
      setSelectedMatch(previous => {
        if (liveMatches.some(match => String(match.id) === previous)) {
          return previous;
        }

        return liveMatches.length > 0
          ? String(liveMatches[0].id)
          : "";
      });

    } catch (err) {
      setMatchError(err.message || "Unable to load live matches");
    } finally {
      setMatchesLoading(false);
    }
  };

  useEffect(() => {
    fetchLiveMatches();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth"
    });
  }, [messages, loading]);

  // Send question to AI
  const sendMessage = async (question = input, matchId = "") => {
    const cleanQuestion = question.trim();

    if (!cleanQuestion || loading) return;

    setError("");
    setInput("");

    const userMessage = {
      id: Date.now(),
      role: "user",
      text: cleanQuestion
    };

    setMessages(prev => [...prev, userMessage]);
    setLoading(true);

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`
        },
        body: JSON.stringify({
          question: cleanQuestion,
          ...(matchId ? { matchId } : {})
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "AI request failed");
      }

      setMessages(prev => [
        ...prev,
        {
          id: Date.now() + 1,
          role: "assistant",
          text: data.answer || "No response received.",
          source: data.source || ""
        }
      ]);

    } catch (err) {
      setError(err.message || "Unable to connect to AI.");

    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  // Analyze selected match
  const analyzeSelectedMatch = () => {
    if (!selectedMatch) {
      setMatchError("Please select a live match first.");
      return;
    }

    const match = matches.find(
      item => String(item.id) === selectedMatch
    );

    if (!match) return;

    const matchName =
      match.name ||
      match.matchName ||
      `${match.teams?.[0]?.name || "Team 1"} vs ${match.teams?.[1]?.name || "Team 2"}`;

    sendMessage(
      `Analyze this selected live cricket match: ${matchName}. Explain the current score, batting performance, bowling performance, match situation and possible winning chances. Use the provided scorecard data only.`,
      selectedMatch
    );
  };

  const clearChat = () => {
    setMessages([]);
    setError("");
    setInput("");
  };

  const handleKeyDown = e => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="min-h-screen bg-[#080f1c] text-white">

      <Navbar />

      <div className="max-w-6xl mx-auto px-4 py-6">

        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">

          <div className="flex items-center gap-3">

            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 flex items-center justify-center">
              <Sparkles className="text-emerald-400" size={25} />
            </div>

            <div>
              <h1 className="text-2xl sm:text-3xl font-bold">
                Krikbuzz AI
              </h1>

              <p className="text-slate-400 text-sm">
                Your personal cricket assistant
              </p>
            </div>

          </div>

          <button
            onClick={clearChat}
            disabled={messages.length === 0}
            className="flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-red-500/20 text-slate-300 hover:text-red-400 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            <Trash2 size={17} />
            Clear Chat
          </button>

        </div>

        {/* AI STATUS */}
        <div className="flex items-center gap-2 mb-5 text-sm text-emerald-400">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          Gemini AI Assistant
        </div>

        {/* LIVE MATCH SELECTOR */}
        <div className="bg-[#101b2d] border border-slate-800 rounded-2xl p-5 mb-6">

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">

            <div className="flex items-center gap-2">
              <Radio size={21} className="text-emerald-400" />

              <h2 className="font-bold text-lg">
                Live Match AI Analysis
              </h2>
            </div>

            <button
              onClick={fetchLiveMatches}
              disabled={matchesLoading}
              className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={matchesLoading ? "animate-spin" : ""}
              />
              Refresh Matches
            </button>

          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400 mb-4">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
            Live matches from Cricket API
          </div>

          {matchesLoading && (
            <p className="text-sm text-slate-400 py-3">
              Loading live matches...
            </p>
          )}

          {!matchesLoading && matches.length === 0 && (
            <div className="bg-[#080f1c] rounded-xl p-4 text-sm text-slate-400">
              No live matches currently available.
            </div>
          )}

          {matches.length > 0 && (
            <>
              <label className="block text-sm text-slate-400 mb-2">
                Select a live match
              </label>

              <select
                value={selectedMatch}
                onChange={e => setSelectedMatch(e.target.value)}
                className="w-full bg-[#080f1c] border border-slate-700 rounded-xl p-3 text-white outline-none focus:border-emerald-500"
              >
                {matches.map((match, index) => (
                  <option
                    key={match.id || index}
                    value={String(match.id)}
                  >
                    {match.name ||
                      match.matchName ||
                      `Live Match ${index + 1}`}
                  </option>
                ))}
              </select>

              <button
                onClick={analyzeSelectedMatch}
                disabled={!selectedMatch || loading}
                className="w-full mt-4 flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-white font-semibold rounded-xl p-3 disabled:opacity-40 transition"
              >
                <BarChart3 size={19} />
                Analyze Selected Match
              </button>
            </>
          )}

          {matchError && (
            <p className="text-sm text-red-400 mt-3">
              {matchError}
            </p>
          )}

        </div>

        {/* CHAT AREA */}
        <div className="bg-[#101b2d] border border-slate-800 rounded-2xl overflow-hidden">

          <div className="h-[480px] sm:h-[550px] overflow-y-auto p-4 sm:p-6 space-y-6">

            {/* WELCOME */}
            {messages.length === 0 && (
              <div className="min-h-full flex flex-col items-center justify-center text-center">

                <div className="w-20 h-20 rounded-3xl bg-emerald-500/10 flex items-center justify-center mb-5">
                  <Bot size={42} className="text-emerald-400" />
                </div>

                <h2 className="text-2xl font-bold mb-2">
                  Hello, Cricket Fan! 🏏
                </h2>

                <p className="text-slate-400 max-w-md mb-8">
                  Ask me anything about cricket, players,
                  match strategies, rules and performance.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl">

                  {suggestions.map((item, index) => {
                    const Icon = item.icon;

                    return (
                      <button
                        key={index}
                        onClick={() => sendMessage(item.question)}
                        disabled={loading}
                        className="flex items-center gap-3 text-left p-4 rounded-xl bg-[#18263b] border border-slate-700 hover:border-emerald-500/50 hover:bg-emerald-500/5 transition"
                      >
                        <Icon
                          size={22}
                          className="text-emerald-400 shrink-0"
                        />

                        <div>
                          <p className="font-semibold text-sm">
                            {item.title}
                          </p>

                          <p className="text-xs text-slate-400 mt-1">
                            Ask AI
                          </p>
                        </div>

                      </button>
                    );
                  })}

                </div>

              </div>
            )}

            {/* MESSAGES */}
            {messages.map(message => (

              <div
                key={message.id}
                className={`flex gap-3 ${
                  message.role === "user"
                    ? "justify-end"
                    : "justify-start"
                }`}
              >

                {message.role === "assistant" && (
                  <div className="w-9 h-9 shrink-0 rounded-xl bg-emerald-500/15 flex items-center justify-center">
                    <Bot
                      size={20}
                      className="text-emerald-400"
                    />
                  </div>
                )}

                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 ${
                    message.role === "user"
                      ? "bg-emerald-600 text-white rounded-br-sm"
                      : "bg-[#1b2a40] text-slate-100 rounded-bl-sm"
                  }`}
                >
                  <p className="text-xs opacity-70 mb-2 font-semibold">
                    {message.role === "user"
                      ? "You"
                      : "Krikbuzz AI"}
                  </p>

                  <p className="text-sm leading-7 whitespace-pre-wrap break-words">
                    {message.text}
                  </p>

                  {message.source && (
                    <p className="text-[10px] text-emerald-400 mt-3">
                      Source: {message.source}
                    </p>
                  )}

                </div>

                {message.role === "user" && (
                  <div className="w-9 h-9 shrink-0 rounded-xl bg-blue-500/15 flex items-center justify-center">
                    <User
                      size={20}
                      className="text-blue-400"
                    />
                  </div>
                )}

              </div>

            ))}

            {/* LOADING */}
            {loading && (
              <div className="flex items-center gap-3">

                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 flex items-center justify-center">
                  <Bot
                    size={20}
                    className="text-emerald-400"
                  />
                </div>

                <div className="bg-[#1b2a40] rounded-xl px-5 py-4 flex gap-2 items-center">

                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-bounce"></span>

                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-bounce [animation-delay:150ms]"></span>

                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-bounce [animation-delay:300ms]"></span>

                  <span className="text-xs text-slate-400 ml-2">
                    AI is thinking...
                  </span>

                </div>

              </div>
            )}

            <div ref={bottomRef} />

          </div>

          {/* ERROR */}
          {error && (
            <div className="mx-4 mb-3 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
              {error}
            </div>
          )}

          {/* INPUT AREA */}
          <div className="border-t border-slate-800 p-4">

            <div className="flex items-end gap-3 bg-[#080f1c] border border-slate-700 rounded-2xl p-2 focus-within:border-emerald-500 transition">

              <textarea
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask anything about cricket..."
                rows={1}
                maxLength={2000}
                className="flex-1 bg-transparent text-white outline-none resize-none px-3 py-3 text-sm max-h-32"
              />

              <button
                onClick={() => sendMessage()}
                disabled={!input.trim() || loading}
                className="w-11 h-11 shrink-0 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition"
              >
                <Send size={19} />
              </button>

            </div>

            <p className="text-center text-xs text-slate-500 mt-3">
              Powered by Gemini AI · Verify important live match information.
            </p>

          </div>

        </div>

      </div>

    </div>
  );
}

export default AskAI;
