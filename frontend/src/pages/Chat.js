
import React, { useEffect, useRef, useState } from "react";
import Navbar from "../components/Navbar";
import { API_BASE, WS_BASE } from "../config/api";

import {
  Send,
  MessageCircle,
  Users,
  Wifi,
  WifiOff,
  Clock,
  Radio,
  Smile,
  X,
  Trash2,
  Reply,
  Pencil,
  Check,
  Copy,
  Search,
  ChevronUp,
  ChevronDown,
  Pin,
  PinOff
} from "lucide-react";

const API_URL = `${API_BASE}/api/chat`;
const WS_URL = `${WS_BASE}/ws?matchId=chat`;

const EMOJIS = [
  "😀", "😂", "🤣", "😊", "😍", "🥰",
  "😎", "😭", "😢", "😡", "🔥", "❤️",
  "👍", "👏", "🙌", "🙏", "💯", "🎉",
  "🏏", "🏆", "🥇", "⚡", "💪", "😱",
  "🤩", "😅", "🤔", "👀", "💚", "🎯",
  "🐐", "🚀", "☝️", "😴", "🥳", "❤️‍🔥"
];

const REACTIONS = ["❤️", "😂", "👍", "🔥"];

function Chat() {
  const [messages, setMessages] = useState([]);
  const [pinnedMessages, setPinnedMessages] = useState([]);

  const [text, setText] = useState("");
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [currentUserId, setCurrentUserId] = useState("");
  const [currentUserRole, setCurrentUserRole] = useState("user");

  const [onlineUsers, setOnlineUsers] = useState(0);
  const [typingUsers, setTypingUsers] = useState([]);

  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [replyMessage, setReplyMessage] = useState(null);

  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editText, setEditText] = useState("");

  const [copiedMessageId, setCopiedMessageId] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResultIndex, setSearchResultIndex] = useState(0);

  const socketRef = useRef(null);
  const bottomRef = useRef(null);
  const reconnectRef = useRef(null);
  const intentionalCloseRef = useRef(false);

  const typingTimeoutRef = useRef(null);
  const typingTimersRef = useRef(new Map());

  const inputRef = useRef(null);
  const messageRefs = useRef(new Map());
  const editInputRef = useRef(null);
  const copyTimeoutRef = useRef(null);

  const getToken = () => localStorage.getItem("token");

  // GET USER ID FROM MESSAGE
  const getMessageUserId = (message) => {
    const user = message?.user;

    if (!user) return "";

    if (typeof user === "object") {
      return user._id?.toString() || user.id?.toString() || "";
    }

    return user.toString();
  };

  // SEARCH FILTER
  const filteredMessages = searchQuery.trim()
    ? messages.filter((message) => {
        const query = searchQuery.trim().toLowerCase();

        return (
          (message.text || "").toLowerCase().includes(query) ||
          (message.senderName || "").toLowerCase().includes(query)
        );
      })
    : messages;

  const activeSearchMessage =
    searchQuery.trim() && filteredMessages.length > 0
      ? filteredMessages[
          Math.min(searchResultIndex, filteredMessages.length - 1)
        ]
      : null;

  // HIGHLIGHT SEARCH MATCHES
  const highlightText = (value, query) => {
    if (!value || !query.trim()) return value;

    const escapedQuery = query.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    const regex = new RegExp(`(${escapedQuery})`, "gi");
    const parts = value.split(regex);

    return parts.map((part, index) => {
      if (part.toLowerCase() === query.toLowerCase()) {
        return (
          <mark
            key={index}
            className="bg-yellow-400 text-black rounded px-0.5"
          >
            {part}
          </mark>
        );
      }

      return part;
    });
  };

  const handleSearchChange = (event) => {
    setSearchQuery(event.target.value);
    setSearchResultIndex(0);
  };

  const clearSearch = () => {
    setSearchQuery("");
    setSearchResultIndex(0);
  };

  const navigateSearchResult = (direction) => {
    if (filteredMessages.length === 0) return;

    const total = filteredMessages.length;

    setSearchResultIndex((previous) => {
      if (direction === "next") {
        return (previous + 1) % total;
      }

      return (previous - 1 + total) % total;
    });
  };

  // SCROLL TO SEARCH RESULT
  useEffect(() => {
    if (!searchQuery.trim() || !filteredMessages.length) return;

    const selectedMessage =
      filteredMessages[
        Math.min(searchResultIndex, filteredMessages.length - 1)
      ];

    if (!selectedMessage) return;

    const timer = setTimeout(() => {
      const element = messageRefs.current.get(selectedMessage._id);

      element?.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
    }, 100);

    return () => clearTimeout(timer);
  }, [searchQuery, searchResultIndex, messages]);

  // LOAD CHAT HISTORY
  const fetchMessages = async () => {
    try {
      const token = getToken();

      if (!token) {
        throw new Error("Please login to use Fan Chat.");
      }

      const response = await fetch(`${API_URL}/messages`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load messages");
      }

      const loadedMessages = (data.messages || []).map((message) => ({
        ...message,
        reactions: message.reactions || [],
        replyTo: message.replyTo || null,
        isEdited: message.isEdited || false,
        editedAt: message.editedAt || null,
        isPinned: message.isPinned || false
      }));

      setMessages((previous) => {
        const combined = [...previous, ...loadedMessages];
        const unique = new Map();

        combined.forEach((message) => {
          unique.set(message._id, message);
        });

        return [...unique.values()].sort(
          (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
        );
      });

      // RESTORE PINNED MESSAGES FROM HISTORY
      setPinnedMessages((previous) => {
        const combined = [...previous, ...loadedMessages.filter(
          (message) => message.isPinned
        )];

        const unique = new Map();

        combined.forEach((message) => {
          if (message.isPinned) {
            unique.set(message._id, message);
          }
        });

        return [...unique.values()].slice(0, 10);
      });

      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // REMOVE TYPING USER
  const removeTypingUser = (userId) => {
    setTypingUsers((previous) =>
      previous.filter((user) => user.id !== userId)
    );

    const timer = typingTimersRef.current.get(userId);

    if (timer) {
      clearTimeout(timer);
      typingTimersRef.current.delete(userId);
    }
  };

  // UPDATE PINNED MESSAGE
  const updatePinnedMessage = (message, isPinned) => {
    if (!message?._id) return;

    setMessages((previous) =>
      previous.map((item) =>
        item._id === message._id
          ? {
              ...item,
              ...message,
              isPinned
            }
          : item
      )
    );

    setPinnedMessages((previous) => {
      if (!isPinned) {
        return previous.filter(
          (item) => item._id !== message._id
        );
      }

      const updated = previous.filter(
        (item) => item._id !== message._id
      );

      return [
        {
          ...message,
          isPinned: true
        },
        ...updated
      ].slice(0, 10);
    });
  };

  // WEBSOCKET CONNECTION
  useEffect(() => {
    intentionalCloseRef.current = false;

    const connectSocket = () => {
      const token = getToken();

      if (!token) {
        setError("Please login to use Fan Chat.");
        setLoading(false);
        return;
      }

      const socket = new WebSocket(WS_URL);
      socketRef.current = socket;

      socket.onopen = () => {
        socket.send(JSON.stringify({
          type: "authenticate",
          token
        }));
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          // AUTHENTICATION SUCCESS
          if (data.type === "connected") {
            setConnected(true);
            setCurrentUserId(data.userId || "");
            setCurrentUserRole(data.role || "user");
            setError("");
          }

          // ONLINE PRESENCE
          if (data.type === "chat:presence") {
            setOnlineUsers(data.onlineUsers || 0);
          }

          // NEW MESSAGE
          if (data.type === "chat:message" && data.message) {
            const newMessage = {
              ...data.message,
              reactions: data.message.reactions || [],
              replyTo: data.message.replyTo || null,
              isEdited: data.message.isEdited || false,
              editedAt: data.message.editedAt || null,
              isPinned: data.message.isPinned || false
            };

            setMessages((previous) => {
              if (previous.some((item) => item._id === newMessage._id)) {
                return previous;
              }

              return [...previous, newMessage];
            });
          }

          // RECEIVE PINNED MESSAGE LIST
          if (data.type === "chat:pinnedList") {
            const list =
              data.pinnedMessages ||
              data.messages ||
              data.pinned ||
              [];

            const validList = Array.isArray(list)
              ? list.filter((item) => item && item._id)
              : [];

            setPinnedMessages(validList.slice(0, 10));

            setMessages((previous) => {
              const unique = new Map(
                previous.map((item) => [item._id, item])
              );

              validList.forEach((item) => {
                unique.set(item._id, {
                  ...unique.get(item._id),
                  ...item,
                  isPinned: true
                });
              });

              return [...unique.values()].sort(
                (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
              );
            });
          }

          // REAL-TIME PIN / UNPIN UPDATE
          if (data.type === "chat:pinUpdated" && data.message) {
            const message = data.message;

            const action = (data.action || "").toLowerCase();

            const isPinned =
              action === "pin" ||
              action === "pinned" ||
              message.isPinned === true;

            updatePinnedMessage(message, isPinned);
          }

          // REAL-TIME EDITED MESSAGE
          if (data.type === "chat:edited" && data.message) {
            setMessages((previous) =>
              previous.map((message) =>
                message._id === data.message._id
                  ? {
                      ...message,
                      ...data.message,
                      reactions: data.message.reactions || [],
                      replyTo: data.message.replyTo || null,
                      isEdited: true
                    }
                  : message
              )
            );

            setPinnedMessages((previous) =>
              previous.map((message) =>
                message._id === data.message._id
                  ? { ...message, ...data.message }
                  : message
              )
            );

            setEditingMessageId(null);
            setEditText("");
            setError("");
          }

          // REAL-TIME REACTIONS
          if (data.type === "chat:reaction") {
            setMessages((previous) =>
              previous.map((message) =>
                message._id === data.messageId
                  ? {
                      ...message,
                      reactions: data.reactions || []
                    }
                  : message
              )
            );
          }

          // DELETE MESSAGE
          if (data.type === "chat:deleted") {
            setMessages((previous) =>
              previous.filter(
                (message) => message._id !== data.messageId
              )
            );

            setPinnedMessages((previous) =>
              previous.filter(
                (message) => message._id !== data.messageId
              )
            );

            setEditingMessageId((previous) =>
              previous === data.messageId ? null : previous
            );

            setReplyMessage((previous) =>
              previous?._id === data.messageId ? null : previous
            );
          }

          // TYPING INDICATOR
          if (data.type === "chat:typing") {
            const userId = data.senderId;

            if (!userId) return;

            if (data.isTyping) {
              setTypingUsers((previous) => {
                const exists = previous.some(
                  (user) => user.id === userId
                );

                if (exists) {
                  return previous.map((user) =>
                    user.id === userId
                      ? { ...user, name: data.senderName }
                      : user
                  );
                }

                return [
                  ...previous,
                  {
                    id: userId,
                    name: data.senderName || "Fan"
                  }
                ];
              });

              const oldTimer = typingTimersRef.current.get(userId);

              if (oldTimer) clearTimeout(oldTimer);

              const timer = setTimeout(() => {
                removeTypingUser(userId);
              }, 2500);

              typingTimersRef.current.set(userId, timer);
            } else {
              removeTypingUser(userId);
            }
          }

          // SERVER ERROR
          if (data.type === "chat:error") {
            setError(data.message || "Something went wrong.");
          }

        } catch (err) {
          console.error("Chat message parsing error:", err);
        }
      };

      socket.onclose = (event) => {
        setConnected(false);

        if (socketRef.current === socket) {
          socketRef.current = null;
        }

        setTypingUsers([]);

        typingTimersRef.current.forEach((timer) => {
          clearTimeout(timer);
        });

        typingTimersRef.current.clear();

        if (intentionalCloseRef.current) return;

        if (event.code === 1008) {
          setError("Your session expired. Please login again.");
          return;
        }

        reconnectRef.current = setTimeout(connectSocket, 3000);
      };

      socket.onerror = () => {
        setConnected(false);
      };
    };

    fetchMessages();
    connectSocket();

    return () => {
      intentionalCloseRef.current = true;

      clearTimeout(reconnectRef.current);
      clearTimeout(typingTimeoutRef.current);
      clearTimeout(copyTimeoutRef.current);

      typingTimersRef.current.forEach((timer) => {
        clearTimeout(timer);
      });

      typingTimersRef.current.clear();

      if (socketRef.current) {
        socketRef.current.close();
        socketRef.current = null;
      }
    };
  }, []);

  // AUTO SCROLL
  useEffect(() => {
    if (searchQuery.trim()) return;

    bottomRef.current?.scrollIntoView({
      behavior: "smooth"
    });
  }, [messages, typingUsers, searchQuery]);

  // SEND TYPING STATUS
  const sendTypingStatus = (isTyping) => {
    const socket = socketRef.current;

    if (
      socket &&
      socket.readyState === WebSocket.OPEN &&
      connected
    ) {
      socket.send(JSON.stringify({
        type: "chat:typing",
        isTyping
      }));
    }
  };

  // HANDLE INPUT
  const handleInputChange = (event) => {
    const value = event.target.value;

    setText(value);

    if (!value.trim()) {
      clearTimeout(typingTimeoutRef.current);
      sendTypingStatus(false);
      return;
    }

    sendTypingStatus(true);

    clearTimeout(typingTimeoutRef.current);

    typingTimeoutRef.current = setTimeout(() => {
      sendTypingStatus(false);
    }, 1200);
  };

  // ADD EMOJI
  const addEmoji = (emoji) => {
    const input = inputRef.current;

    if (!input) {
      setText((previous) => {
        if (previous.length >= 500) return previous;
        return previous + emoji;
      });

      setShowEmojiPicker(false);
      return;
    }

    const start = input.selectionStart;
    const end = input.selectionEnd;

    const updatedText =
      text.slice(0, start) + emoji + text.slice(end);

    if (updatedText.length > 500) return;

    setText(updatedText);
    setShowEmojiPicker(false);

    setTimeout(() => {
      input.focus();

      const cursorPosition = start + emoji.length;

      input.setSelectionRange(cursorPosition, cursorPosition);
    }, 0);

    if (updatedText.trim()) {
      sendTypingStatus(true);

      clearTimeout(typingTimeoutRef.current);

      typingTimeoutRef.current = setTimeout(() => {
        sendTypingStatus(false);
      }, 1200);
    }
  };

  // SELECT MESSAGE TO REPLY
  const handleReply = (message) => {
    setReplyMessage(message);
    setShowEmojiPicker(false);

    setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
  };

  const cancelReply = () => {
    setReplyMessage(null);
  };

  // JUMP TO ORIGINAL MESSAGE
  const jumpToMessage = (messageId) => {
    const element = messageRefs.current.get(messageId);

    if (!element) {
      setError("Original message is not loaded.");
      return;
    }

    element.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });

    element.classList.add("ring-2", "ring-emerald-400");

    setTimeout(() => {
      element.classList.remove("ring-2", "ring-emerald-400");
    }, 1500);
  };

  // COPY MESSAGE
  const handleCopyMessage = async (message) => {
    try {
      await navigator.clipboard.writeText(message.text);

      setCopiedMessageId(message._id);
      setError("");

      clearTimeout(copyTimeoutRef.current);

      copyTimeoutRef.current = setTimeout(() => {
        setCopiedMessageId((previous) =>
          previous === message._id ? null : previous
        );
      }, 1800);

    } catch (err) {
      console.error("Copy failed:", err);
      setError("Unable to copy message. Please check clipboard permissions.");
    }
  };

  // START EDITING
  const handleEdit = (message) => {
    setEditingMessageId(message._id);
    setEditText(message.text);
    setReplyMessage(null);
    setShowEmojiPicker(false);
    setError("");

    setTimeout(() => {
      editInputRef.current?.focus();
    }, 100);
  };

  const cancelEdit = () => {
    setEditingMessageId(null);
    setEditText("");
  };

  // SAVE EDIT
  const saveEdit = (event, messageId) => {
    if (event) event.preventDefault();

    const updatedText = editText.trim();

    if (!updatedText || updatedText.length > 500) {
      setError("Message must contain 1 to 500 characters.");
      return;
    }

    const socket = socketRef.current;

    if (
      !socket ||
      socket.readyState !== WebSocket.OPEN ||
      !connected
    ) {
      setError("Chat is disconnected. Please wait...");
      return;
    }

    socket.send(JSON.stringify({
      type: "chat:edit",
      messageId,
      text: updatedText
    }));

    setError("");
  };

  // SEND MESSAGE WITH REPLY
  const sendMessage = (event) => {
    event.preventDefault();

    const message = text.trim();

    if (!message || message.length > 500) return;

    const socket = socketRef.current;

    if (
      !socket ||
      socket.readyState !== WebSocket.OPEN ||
      !connected
    ) {
      setError("Chat is disconnected. Please wait...");
      return;
    }

    clearTimeout(typingTimeoutRef.current);
    sendTypingStatus(false);

    socket.send(JSON.stringify({
      type: "chat:send",
      text: message,
      replyTo: replyMessage?._id || null
    }));

    setText("");
    setReplyMessage(null);
    setError("");
    setShowEmojiPicker(false);
  };

  // SEND REACTION
  const handleReaction = (messageId, emoji) => {
    const socket = socketRef.current;

    if (
      !socket ||
      socket.readyState !== WebSocket.OPEN ||
      !connected
    ) {
      setError("Chat is disconnected. Please wait...");
      return;
    }

    socket.send(JSON.stringify({
      type: "chat:reaction",
      messageId,
      emoji
    }));

    setError("");
  };

  // PIN / UNPIN MESSAGE
  const handlePinMessage = (message) => {
    const isOwner = getMessageUserId(message) === currentUserId;
    const isAdmin = currentUserRole === "admin";

    if (!isOwner && !isAdmin) {
      setError("Only the message owner or admin can pin this message.");
      return;
    }

    const socket = socketRef.current;

    if (
      !socket ||
      socket.readyState !== WebSocket.OPEN ||
      !connected
    ) {
      setError("Chat is disconnected. Please wait...");
      return;
    }

    const type = message.isPinned ? "chat:unpin" : "chat:pin";

    socket.send(JSON.stringify({
      type,
      messageId: message._id
    }));

    setError("");
  };

  // DELETE MESSAGE
  const handleDeleteMessage = (message) => {
    const isOwner = getMessageUserId(message) === currentUserId;
    const isAdmin = currentUserRole === "admin";

    if (!isOwner && !isAdmin) {
      setError("You cannot delete this message.");
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to delete this message?"
    );

    if (!confirmed) return;

    const socket = socketRef.current;

    if (
      !socket ||
      socket.readyState !== WebSocket.OPEN ||
      !connected
    ) {
      setError("Chat is disconnected. Please wait...");
      return;
    }

    socket.send(JSON.stringify({
      type: "chat:delete",
      messageId: message._id
    }));

    setError("");
  };

  // GET REACTION COUNTS
  const getReactionCounts = (reactions = []) => {
    return REACTIONS.map((emoji) => {
      const matching = reactions.filter(
        (reaction) => reaction.emoji === emoji
      );

      const reacted = matching.some(
        (reaction) =>
          reaction.user?.toString() === currentUserId
      );

      return {
        emoji,
        count: matching.length,
        reacted
      };
    });
  };

  // FORMAT TIME
  const formatTime = (date) => {
    return new Date(date).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  // FORMAT DATE
  const formatDate = (date) => {
    return new Date(date).toLocaleDateString([], {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
  };

  return (
    <div className="min-h-screen bg-[#080f1c] text-white">
      <Navbar />

      <div className="max-w-5xl mx-auto px-4 py-8">

        {/* PAGE HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <MessageCircle className="text-emerald-400" />
              Fan Chat
            </h1>

            <p className="text-slate-400 mt-2">
              Connect with cricket fans and discuss the match.
            </p>
          </div>

          <div className={`flex items-center gap-2 text-sm ${
            connected ? "text-emerald-400" : "text-red-400"
          }`}>
            {connected ? <Wifi size={18} /> : <WifiOff size={18} />}
            {connected ? "Connected" : "Disconnected"}
          </div>
        </div>

        {/* ONLINE STATS */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-[#111c2e] border border-slate-700 rounded-xl p-4">
            <div className="flex items-center gap-3">
              <Users className="text-emerald-400" />
              <div>
                <p className="text-2xl font-bold">{onlineUsers}</p>
                <p className="text-xs text-slate-400">
                  Online connections
                </p>
              </div>
            </div>
          </div>

          <div className="bg-[#111c2e] border border-slate-700 rounded-xl p-4">
            <div className="flex items-center gap-3">
              <Radio className="text-blue-400" />
              <div>
                <p className="text-2xl font-bold">{messages.length}</p>
                <p className="text-xs text-slate-400">
                  Loaded messages
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* CHAT CONTAINER */}
        <div className="bg-[#111c2e] border border-slate-700 rounded-2xl overflow-hidden">

          {/* CHAT HEADER */}
          <div className="p-4 border-b border-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-emerald-500/20 flex items-center justify-center">
                <Users className="text-emerald-400" />
              </div>

              <div>
                <h2 className="font-semibold">
                  Cricket Fans Community
                </h2>
                <p className="text-xs text-slate-400">
                  Real-time fan discussion
                </p>
              </div>
            </div>

            <span className="text-xs text-emerald-400">
              {onlineUsers} online
            </span>
          </div>

          {/* PINNED MESSAGES SECTION */}
          {pinnedMessages.length > 0 && (
            <div className="p-4 border-b border-slate-700 bg-emerald-500/5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-emerald-400">
                  <Pin size={16} />
                  Pinned Messages
                </h3>

                <span className="text-xs text-slate-400">
                  {pinnedMessages.length} pinned
                </span>
              </div>

              <div className="space-y-2">
                {pinnedMessages.map((message) => (
                  <div
                    key={message._id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#080f1c] border border-slate-700"
                  >
                    <button
                      type="button"
                      onClick={() => jumpToMessage(message._id)}
                      className="flex-1 min-w-0 text-left"
                    >
                      <p className="text-xs text-emerald-400 font-semibold mb-1">
                        {message.senderName || "Fan"}
                      </p>

                      <p className="text-sm text-slate-200 truncate">
                        {message.text}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => handlePinMessage(message)}
                      disabled={
                        !connected ||
                        (getMessageUserId(message) !== currentUserId &&
                          currentUserRole !== "admin")
                      }
                      title="Unpin message"
                      className="shrink-0 flex items-center gap-1 text-xs text-red-400 hover:text-red-300 disabled:opacity-40"
                    >
                      <PinOff size={15} />
                      Unpin
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SEARCH MESSAGES */}
          <div className="p-4 border-b border-slate-700">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex-1 min-w-[180px] relative">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type="text"
                  value={searchQuery}
                  onChange={handleSearchChange}
                  placeholder="Search messages or sender..."
                  className="w-full bg-[#080f1c] border border-slate-700 rounded-xl pl-10 pr-10 py-3 text-sm outline-none focus:border-emerald-500"
                />

                {searchQuery && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    title="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    <X size={17} />
                  </button>
                )}
              </div>

              {searchQuery.trim() && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400 whitespace-nowrap">
                    {filteredMessages.length > 0
                      ? `${searchResultIndex + 1} of ${filteredMessages.length}`
                      : "0 results"}
                  </span>

                  <button
                    type="button"
                    onClick={() => navigateSearchResult("previous")}
                    disabled={filteredMessages.length === 0}
                    title="Previous result"
                    className="p-2 rounded-lg bg-[#080f1c] border border-slate-700 hover:border-emerald-400 disabled:opacity-40"
                  >
                    <ChevronUp size={18} />
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateSearchResult("next")}
                    disabled={filteredMessages.length === 0}
                    title="Next result"
                    className="p-2 rounded-lg bg-[#080f1c] border border-slate-700 hover:border-emerald-400 disabled:opacity-40"
                  >
                    <ChevronDown size={18} />
                  </button>
                </div>
              )}
            </div>

            {searchQuery.trim() && (
              <p className="text-xs text-slate-500 mt-2">
                Searching loaded messages by message text and sender name.
              </p>
            )}
          </div>

          {/* MESSAGES */}
          <div className="h-[480px] overflow-y-auto p-4 space-y-5">

            {loading && (
              <p className="text-center text-slate-400 py-10">
                Loading messages...
              </p>
            )}

            {!loading && messages.length === 0 && (
              <div className="text-center py-20">
                <MessageCircle
                  size={45}
                  className="mx-auto text-slate-600 mb-4"
                />
                <p className="text-slate-300 font-semibold">
                  No messages yet
                </p>
                <p className="text-slate-500 text-sm mt-2">
                  Start the conversation!
                </p>
              </div>
            )}

            {!loading &&
              messages.length > 0 &&
              searchQuery.trim() &&
              filteredMessages.length === 0 && (
                <div className="text-center py-20">
                  <Search
                    size={42}
                    className="mx-auto text-slate-600 mb-4"
                  />
                  <p className="text-slate-300 font-semibold">
                    No matching messages
                  </p>
                  <p className="text-slate-500 text-sm mt-2">
                    Try another keyword or sender name.
                  </p>
                </div>
              )}

            {filteredMessages.map((message, index) => {
              const isMine =
                currentUserId &&
                getMessageUserId(message) === currentUserId;

              const canDelete =
                isMine || currentUserRole === "admin";

              const canEdit = isMine;

              const canPin =
                isMine || currentUserRole === "admin";

              const isEditing =
                editingMessageId === message._id;

              const isCopied =
                copiedMessageId === message._id;

              const isActiveSearchResult =
                activeSearchMessage?._id === message._id;

              const previousMessage = filteredMessages[index - 1];

              const showDate =
                !previousMessage ||
                formatDate(previousMessage.createdAt) !==
                  formatDate(message.createdAt);

              const reactionCounts = getReactionCounts(
                message.reactions || []
              );

              return (
                <React.Fragment key={message._id}>

                  {showDate && (
                    <div className="flex justify-center">
                      <span className="text-xs bg-[#080f1c] text-slate-400 px-4 py-2 rounded-full">
                        {formatDate(message.createdAt)}
                      </span>
                    </div>
                  )}

                  <div
                    ref={(element) => {
                      if (element) {
                        messageRefs.current.set(message._id, element);
                      } else {
                        messageRefs.current.delete(message._id);
                      }
                    }}
                    className={`flex transition-all duration-300 rounded-xl ${
                      isMine ? "justify-end" : "justify-start"
                    } ${
                      isActiveSearchResult
                        ? "ring-2 ring-yellow-400 rounded-xl"
                        : ""
                    }`}
                  >
                    <div className={`flex gap-2 max-w-[85%] ${
                      isMine ? "flex-row-reverse" : "flex-row"
                    }`}>

                      <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm shrink-0 ${
                        isMine
                          ? "bg-blue-500/20 text-blue-400"
                          : "bg-emerald-500/20 text-emerald-400"
                      }`}>
                        {(message.senderName || "F")
                          .charAt(0)
                          .toUpperCase()}
                      </div>

                      <div className={`min-w-0 ${
                        isMine ? "text-right" : "text-left"
                      }`}>

                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-semibold text-slate-300">
                            {searchQuery.trim()
                              ? highlightText(
                                  isMine ? "You" : (message.senderName || "Fan"),
                                  searchQuery.trim()
                                )
                              : (isMine ? "You" : message.senderName)}
                          </span>

                          {isMine && (
                            <span className="text-[10px] text-blue-400">
                              You
                            </span>
                          )}
                        </div>

                        {/* REPLIED MESSAGE */}
                        {message.replyTo && (
                          <button
                            type="button"
                            onClick={() =>
                              jumpToMessage(message.replyTo._id)
                            }
                            className={`w-full text-left mb-2 p-2 rounded-lg border-l-4 border-emerald-400 bg-[#080f1c]/80 hover:bg-[#080f1c] transition ${
                              isMine ? "text-right" : "text-left"
                            }`}
                          >
                            <p className="text-xs font-semibold text-emerald-400">
                              <Reply size={12} className="inline mr-1" />
                              {message.replyTo.senderName}
                            </p>

                            <p className="text-xs text-slate-400 mt-1 truncate">
                              {message.replyTo.text}
                            </p>
                          </button>
                        )}

                        {/* EDIT MESSAGE INPUT */}
                        {isEditing ? (
                          <form
                            onSubmit={(event) =>
                              saveEdit(event, message._id)
                            }
                            className="w-full min-w-[220px]"
                          >
                            <textarea
                              ref={editInputRef}
                              value={editText}
                              onChange={(event) =>
                                setEditText(event.target.value.slice(0, 500))
                              }
                              maxLength={500}
                              rows={3}
                              className="w-full bg-[#080f1c] border border-emerald-500 rounded-xl px-3 py-3 text-sm outline-none resize-y"
                            />

                            <p className="text-xs text-slate-500 mt-1">
                              {editText.length}/500
                            </p>

                            <div className="flex justify-end gap-2 mt-2">
                              <button
                                type="button"
                                onClick={cancelEdit}
                                className="px-3 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs flex items-center gap-1"
                              >
                                <X size={14} />
                                Cancel
                              </button>

                              <button
                                type="submit"
                                disabled={
                                  !connected ||
                                  !editText.trim() ||
                                  editText.trim() === message.text
                                }
                                className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 disabled:bg-slate-700 text-xs flex items-center gap-1"
                              >
                                <Check size={14} />
                                Save
                              </button>
                            </div>
                          </form>
                        ) : (
                          <>
                            {/* PINNED BADGE */}
                            {message.isPinned && (
                              <div className={`flex mb-2 ${
                                isMine ? "justify-end" : "justify-start"
                              }`}>
                                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-full px-2 py-1">
                                  <Pin size={10} />
                                  Pinned
                                </span>
                              </div>
                            )}

                            {/* MESSAGE */}
                            <div className={`px-4 py-3 rounded-2xl text-sm break-words whitespace-pre-wrap ${
                              isMine
                                ? "bg-emerald-600 text-white rounded-tr-sm"
                                : "bg-[#1e2c40] text-slate-200 rounded-tl-sm"
                            }`}>
                              {searchQuery.trim()
                                ? highlightText(
                                    message.text || "",
                                    searchQuery.trim()
                                  )
                                : message.text}
                            </div>

                            {message.isEdited && (
                              <p className="text-[10px] text-slate-500 mt-1 italic">
                                Edited
                              </p>
                            )}
                          </>
                        )}

                        {/* REACTIONS */}
                        {!isEditing && (
                          <div className={`flex flex-wrap gap-1.5 mt-2 ${
                            isMine ? "justify-end" : "justify-start"
                          }`}>
                            {reactionCounts.map((reaction) => (
                              <button
                                key={reaction.emoji}
                                type="button"
                                onClick={() =>
                                  handleReaction(
                                    message._id,
                                    reaction.emoji
                                  )
                                }
                                disabled={!connected}
                                title={`React with ${reaction.emoji}`}
                                className={`min-w-9 px-2 py-1 rounded-full border text-xs flex items-center justify-center gap-1 transition ${
                                  reaction.reacted
                                    ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                                    : "bg-[#080f1c] border-slate-700 text-slate-300 hover:border-emerald-400"
                                } disabled:opacity-50`}
                              >
                                <span>{reaction.emoji}</span>
                                {reaction.count > 0 && (
                                  <span>{reaction.count}</span>
                                )}
                              </button>
                            ))}
                          </div>
                        )}

                        {/* TIME, COPY, REPLY, EDIT, PIN AND DELETE */}
                        <div className={`flex flex-wrap items-center gap-3 mt-2 text-[10px] text-slate-500 ${
                          isMine ? "justify-end" : "justify-start"
                        }`}>

                          <span className="flex items-center gap-1">
                            <Clock size={10} />
                            {formatTime(message.createdAt)}
                          </span>

                          {!isEditing && (
                            <>
                              {/* COPY */}
                              <button
                                type="button"
                                onClick={() => handleCopyMessage(message)}
                                title="Copy message"
                                className={`flex items-center gap-1 ${
                                  isCopied
                                    ? "text-emerald-400"
                                    : "text-slate-400 hover:text-white"
                                }`}
                              >
                                {isCopied ? (
                                  <Check size={12} />
                                ) : (
                                  <Copy size={12} />
                                )}
                                {isCopied ? "Copied!" : "Copy"}
                              </button>

                              {/* REPLY */}
                              <button
                                type="button"
                                onClick={() => handleReply(message)}
                                disabled={!connected}
                                className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300 disabled:opacity-40"
                              >
                                <Reply size={12} />
                                Reply
                              </button>

                              {/* EDIT */}
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => handleEdit(message)}
                                  disabled={!connected}
                                  title="Edit message"
                                  className="flex items-center gap-1 text-blue-400 hover:text-blue-300 disabled:opacity-40"
                                >
                                  <Pencil size={12} />
                                  Edit
                                </button>
                              )}

                              {/* PIN / UNPIN */}
                              {canPin && (
                                <button
                                  type="button"
                                  onClick={() => handlePinMessage(message)}
                                  disabled={!connected}
                                  title={message.isPinned ? "Unpin message" : "Pin message"}
                                  className={`flex items-center gap-1 disabled:opacity-40 ${
                                    message.isPinned
                                      ? "text-amber-400 hover:text-amber-300"
                                      : "text-slate-400 hover:text-emerald-400"
                                  }`}
                                >
                                  {message.isPinned ? (
                                    <PinOff size={12} />
                                  ) : (
                                    <Pin size={12} />
                                  )}
                                  {message.isPinned ? "Unpin" : "Pin"}
                                </button>
                              )}

                              {/* DELETE */}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteMessage(message)
                                  }
                                  disabled={!connected}
                                  title="Delete message"
                                  className="flex items-center gap-1 text-red-400 hover:text-red-300 disabled:opacity-40"
                                >
                                  <Trash2 size={12} />
                                  Delete
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}

            {/* TYPING INDICATOR */}
            {!searchQuery.trim() && typingUsers.length > 0 && (
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                  {typingUsers[0].name.charAt(0).toUpperCase()}
                </div>

                <div className="bg-[#1e2c40] px-4 py-3 rounded-2xl rounded-tl-sm">
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-slate-300 mr-1">
                      {typingUsers.length === 1
                        ? `${typingUsers[0].name} is typing`
                        : `${typingUsers.length} people are typing`}
                    </span>

                    <span className="flex gap-1 items-center">
                      <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-bounce" />
                      <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-bounce [animation-delay:150ms]" />
                      <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-bounce [animation-delay:300ms]" />
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* ERROR */}
          {error && (
            <div className="px-4 py-2 text-sm text-red-400">
              {error}
            </div>
          )}

          {/* MESSAGE INPUT */}
          <form
            onSubmit={sendMessage}
            className="p-4 border-t border-slate-700"
          >

            {/* REPLY PREVIEW */}
            {replyMessage && (
              <div className="mb-3 p-3 bg-[#080f1c] border-l-4 border-emerald-400 rounded-lg flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-emerald-400 flex items-center gap-1">
                    <Reply size={14} />
                    Replying to {replyMessage.senderName}
                  </p>

                  <p className="text-sm text-slate-400 truncate mt-1">
                    {replyMessage.text}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={cancelReply}
                  className="text-slate-400 hover:text-white shrink-0"
                  title="Cancel reply"
                >
                  <X size={20} />
                </button>
              </div>
            )}

            {/* EMOJI PICKER */}
            {showEmojiPicker && (
              <div className="mb-4 bg-[#080f1c] border border-slate-700 rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-slate-300">
                    Choose an emoji
                  </h3>

                  <button
                    type="button"
                    onClick={() => setShowEmojiPicker(false)}
                    className="text-slate-400 hover:text-white"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="grid grid-cols-6 sm:grid-cols-9 gap-2">
                  {EMOJIS.map((emoji, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() => addEmoji(emoji)}
                      className="text-2xl p-2 rounded-lg hover:bg-[#1e2c40] transition hover:scale-110"
                      title={`Add ${emoji}`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-2 items-start">

              {/* EMOJI BUTTON */}
              <button
                type="button"
                onClick={() =>
                  setShowEmojiPicker((previous) => !previous)
                }
                className={`h-12 w-12 shrink-0 rounded-xl flex items-center justify-center transition ${
                  showEmojiPicker
                    ? "bg-emerald-500 text-white"
                    : "bg-[#080f1c] border border-slate-700 text-slate-300 hover:text-emerald-400"
                }`}
                title="Choose emoji"
              >
                <Smile size={22} />
              </button>

              <div className="flex-1 min-w-0">
                <input
                  ref={inputRef}
                  type="text"
                  value={text}
                  onChange={handleInputChange}
                  maxLength={500}
                  placeholder={
                    replyMessage
                      ? "Write your reply..."
                      : "Type your cricket message..."
                  }
                  className="w-full bg-[#080f1c] border border-slate-700 rounded-xl px-4 py-3 outline-none focus:border-emerald-500"
                />

                <p className="text-xs text-slate-500 mt-1 text-right">
                  {text.length}/500
                </p>
              </div>

              {/* SEND BUTTON */}
              <button
                type="submit"
                disabled={!connected || !text.trim()}
                className="bg-emerald-500 hover:bg-emerald-600 disabled:bg-slate-700 disabled:cursor-not-allowed px-5 h-12 rounded-xl flex items-center justify-center transition"
              >
                <Send size={20} />
              </button>
            </div>
          </form>
        </div>

        <p className="text-center text-xs text-slate-500 mt-4">
          Be respectful. Keep the cricket discussion friendly! 🏏
        </p>

      </div>
    </div>
  );
}

export default Chat;
