
import React, { useCallback, useEffect, useState } from "react";
import { API_BASE } from "../../config/api";
import {
  BarChart3,
  Plus,
  RefreshCw,
  X,
  Lock,
  Vote
} from "lucide-react";

const API_URL = `${API_BASE}/api/polls`;

function getUserId() {
  try {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    return String(user.id || user._id || user.userId || "");
  } catch {
    return "";
  }
}

function getId(value) {
  if (!value) return "";
  return String(value._id || value.id || value);
}

function LivePolls({ matchId = "demo" }) {
  const [polls, setPolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [creating, setCreating] = useState(false);
  const [votingId, setVotingId] = useState("");

  const userId = getUserId();

  const getHeaders = () => ({
    Authorization: "Bearer " + localStorage.getItem("token")
  });

  const fetchPolls = useCallback(async (showLoader = false) => {
    if (showLoader) {
      setRefreshing(true);
    }

    try {
      const response = await fetch(
        `${API_URL}/${encodeURIComponent(matchId)}`,
        {
          headers: {
            Authorization: "Bearer " + localStorage.getItem("token")
          }
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load polls");
      }

      setPolls(data.polls || []);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load polls");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [matchId]);

  useEffect(() => {
    fetchPolls();

    const timer = setInterval(() => {
      fetchPolls();
    }, 5000);

    return () => clearInterval(timer);
  }, [fetchPolls]);

  const addOption = () => {
    if (options.length < 6) {
      setOptions([...options, ""]);
    }
  };

  const removeOption = (index) => {
    if (options.length <= 2) return;

    setOptions(options.filter((_, i) => i !== index));
  };

  const updateOption = (index, value) => {
    setOptions(
      options.map((option, i) =>
        i === index ? value : option
      )
    );
  };

  const createPoll = async (e) => {
    e.preventDefault();

    const cleanQuestion = question.trim();
    const cleanOptions = options.map((option) => option.trim());

    if (!cleanQuestion) {
      setError("Please enter a poll question.");
      return;
    }

    if (cleanOptions.some((option) => !option)) {
      setError("Please fill in every option.");
      return;
    }

    if (new Set(cleanOptions.map((o) => o.toLowerCase())).size !== cleanOptions.length) {
      setError("Please enter unique options.");
      return;
    }

    setCreating(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          ...getHeaders(),
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          matchId,
          question: cleanQuestion,
          options: cleanOptions
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not create poll");
      }

      setQuestion("");
      setOptions(["", ""]);
      setMessage("Poll created successfully!");

      await fetchPolls();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const votePoll = async (pollId, optionIndex) => {
    setVotingId(pollId);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/${pollId}/vote`, {
        method: "POST",
        headers: {
          ...getHeaders(),
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ optionIndex })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Vote could not be submitted");
      }

      setMessage("Your vote has been submitted!");
      await fetchPolls();
    } catch (err) {
      setError(err.message);
      await fetchPolls();
    } finally {
      setVotingId("");
    }
  };

  const closePoll = async (pollId) => {
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/${pollId}/close`, {
        method: "PATCH",
        headers: getHeaders()
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not close poll");
      }

      setMessage("Poll closed successfully!");
      await fetchPolls();
    } catch (err) {
      setError(err.message);
    }
  };

  const hasVoted = (poll) => {
    const voters = poll.voters || [];

    return (
      voters.some((voter) => getId(voter) === userId) ||
      false
    );
  };

  const isCreator = (poll) => {
    return userId && getId(poll.createdBy) === userId;
  };

  const isExpired = (poll) => {
    return poll.expiresAt && new Date(poll.expiresAt).getTime() <= Date.now();
  };

  const isPollActive = (poll) => {
    return poll.isActive !== false && !isExpired(poll);
  };

  return (
    <div className="mt-8 rounded-2xl border border-gray-700 bg-gray-900 p-5 text-white shadow-lg">

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="text-blue-400" size={24} />
            <h2 className="text-xl font-bold">Live Match Polls</h2>
          </div>
          <p className="mt-1 text-sm text-gray-400">
            Vote and see what other fans think.
          </p>
        </div>

        <button
          onClick={() => fetchPolls(true)}
          disabled={refreshing}
          className="flex items-center gap-2 rounded-lg bg-gray-800 px-3 py-2 text-sm hover:bg-gray-700 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={refreshing ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {message && (
        <div className="mb-4 rounded-lg border border-green-500/30 bg-green-500/10 p-3 text-sm text-green-300">
          {message}
        </div>
      )}

      {/* Create Poll */}

      <form
        onSubmit={createPoll}
        className="mb-8 rounded-xl border border-gray-700 bg-gray-800/60 p-4"
      >
        <h3 className="mb-4 font-semibold">Create a Poll</h3>

        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Enter your poll question..."
          maxLength={200}
          className="mb-3 w-full rounded-lg border border-gray-600 bg-gray-900 px-3 py-3 text-white outline-none focus:border-blue-500"
        />

        <div className="space-y-2">
          {options.map((option, index) => (
            <div key={index} className="flex gap-2">
              <input
                type="text"
                value={option}
                onChange={(e) => updateOption(index, e.target.value)}
                placeholder={`Option ${index + 1}`}
                className="min-w-0 flex-1 rounded-lg border border-gray-600 bg-gray-900 px-3 py-2 text-white outline-none focus:border-blue-500"
              />

              {options.length > 2 && (
                <button
                  type="button"
                  onClick={() => removeOption(index)}
                  className="rounded-lg bg-red-500/10 px-3 text-red-400 hover:bg-red-500/20"
                  title="Remove option"
                >
                  <X size={18} />
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          {options.length < 6 && (
            <button
              type="button"
              onClick={addOption}
              className="flex items-center gap-2 rounded-lg border border-gray-600 px-3 py-2 text-sm text-gray-300 hover:bg-gray-700"
            >
              <Plus size={16} />
              Add Option
            </button>
          )}

          <button
            type="submit"
            disabled={creating}
            className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold hover:bg-blue-500 disabled:opacity-50"
          >
            {creating ? "Creating..." : "Create Poll"}
          </button>
        </div>

        <p className="mt-3 text-xs text-gray-500">
          Add between 2 and 6 options.
        </p>
      </form>

      {/* Poll List */}

      <div className="space-y-5">
        {loading ? (
          <p className="py-6 text-center text-gray-400">
            Loading polls...
          </p>
        ) : polls.length === 0 ? (
          <p className="py-8 text-center text-gray-400">
            No polls available. Create the first poll!
          </p>
        ) : (
          polls.map((poll) => {
            const totalVotes = (poll.options || []).reduce(
              (total, option) => total + (Number(option.votes) || 0),
              0
            );

            const voted = hasVoted(poll);
            const active = isPollActive(poll);

            return (
              <div
                key={poll._id}
                className="rounded-xl border border-gray-700 bg-gray-800/60 p-4"
              >
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-white">
                      {poll.question}
                    </h3>
                    <p className="mt-1 text-xs text-gray-400">
                      {totalVotes} vote{totalVotes !== 1 ? "s" : ""}
                    </p>
                  </div>

                  <span
                    className={`rounded-full px-3 py-1 text-xs ${
                      active
                        ? "bg-green-500/10 text-green-400"
                        : "bg-gray-700 text-gray-400"
                    }`}
                  >
                    {active ? "Active" : "Closed"}
                  </span>
                </div>

                <div className="space-y-4">
                  {(poll.options || []).map((option, index) => {
                    const votes = Number(option.votes) || 0;

                    const percentage = totalVotes > 0
                      ? Math.round((votes / totalVotes) * 100)
                      : 0;

                    return (
                      <div key={index}>
                        <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                          <span className="text-gray-200">
                            {option.text}
                          </span>

                          <span className="text-gray-400">
                            {percentage}% ({votes})
                          </span>
                        </div>

                        <div className="h-2 overflow-hidden rounded-full bg-gray-700">
                          <div
                            className="h-full rounded-full bg-blue-500 transition-all duration-500"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>

                        {active && !voted && (
                          <button
                            onClick={() => votePoll(poll._id, index)}
                            disabled={votingId === poll._id}
                            className="mt-2 flex items-center gap-2 rounded-lg border border-blue-500/40 px-3 py-1.5 text-xs text-blue-300 hover:bg-blue-500/10 disabled:opacity-50"
                          >
                            <Vote size={14} />
                            {votingId === poll._id
                              ? "Submitting..."
                              : "Vote"}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-gray-700 pt-3">
                  <p className="text-xs text-gray-400">
                    {voted
                      ? "You have voted in this poll."
                      : active
                        ? "Choose one option to vote."
                        : "Voting is closed."}
                  </p>

                  {isCreator(poll) && active && (
                    <button
                      onClick={() => closePoll(poll._id)}
                      className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs text-red-400 hover:bg-red-500/10"
                    >
                      <Lock size={14} />
                      Close Poll
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      <p className="mt-5 text-center text-xs text-gray-500">
        Results refresh automatically every 5 seconds.
      </p>
    </div>
  );
}

export default LivePolls;
