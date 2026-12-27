
import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { API_BASE } from "../config/api";

import {
  Activity,
  Trophy,
  MessageCircle,
  BrainCircuit,
  Menu,
  LogOut,
  UserCircle,
  X,
  Target,
  Bell,
  Check,
  CheckCheck,
  Trash2,
  Circle,
  Zap,
  AlertTriangle,
  Clock,
  BarChart3,
  Users,
  ShieldCheck
} from "lucide-react";

function Navbar() {
  const navigate = useNavigate();
  const notificationRef = useRef(null);

  const [loggedIn, setLoggedIn] = useState(
    !!localStorage.getItem("token")
  );

  const [isAdmin, setIsAdmin] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationLoading, setNotificationLoading] = useState(false);

  const API_URL = API_BASE;

  // Verify login and admin role from backend
  useEffect(() => {
    const checkLogin = () => {
      const token = localStorage.getItem("token");

      setLoggedIn(!!token);

      if (!token) {
        setIsAdmin(false);
        return;
      }

      fetch(`${API_URL}/api/auth/me`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      })
        .then(async response => {
          const data = await response.json();

          if (!response.ok) {
            throw new Error(data.message || "Authentication failed");
          }

          setIsAdmin(
            data.authenticated === true &&
            data.user?.role === "admin"
          );
        })
        .catch(error => {
          console.error("Role verification error:", error);
          setIsAdmin(false);
        });
    };

    checkLogin();

    window.addEventListener("storage", checkLogin);

    return () => {
      window.removeEventListener("storage", checkLogin);
    };
  }, []);

  const fetchNotifications = async () => {
    const token = localStorage.getItem("token");

    if (!token) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    try {
      setNotificationLoading(true);

      const response = await fetch(
        `${API_URL}/api/notifications`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      if (response.status === 401) {
        setNotifications([]);
        setUnreadCount(0);
        return;
      }

      const data = await response.json();

      if (data.success) {
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (error) {
      console.error("Notification fetch error:", error);
    } finally {
      setNotificationLoading(false);
    }
  };

  useEffect(() => {
    if (!loggedIn) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    fetchNotifications();

    const interval = setInterval(() => {
      fetchNotifications();
    }, 5000);

    return () => clearInterval(interval);
  }, [loggedIn]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target)
      ) {
        setNotificationOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    setLoggedIn(false);
    setIsAdmin(false);
    setNotifications([]);
    setUnreadCount(0);
    setNotificationOpen(false);
    setMobileOpen(false);

    navigate("/login", { replace: true });
  };

  const closeMobileMenu = () => {
    setMobileOpen(false);
  };

  const markAsRead = async (id) => {
    const token = localStorage.getItem("token");

    try {
      const response = await fetch(
        `${API_URL}/api/notifications/${id}/read`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await response.json();

      if (data.success) {
        setNotifications(previous =>
          previous.map(notification =>
            notification._id === id
              ? { ...notification, isRead: true }
              : notification
          )
        );

        setUnreadCount(data.unreadCount);
      }
    } catch (error) {
      console.error("Mark notification read error:", error);
    }
  };

  const markAllAsRead = async () => {
    const token = localStorage.getItem("token");

    try {
      const response = await fetch(
        `${API_URL}/api/notifications/read-all`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await response.json();

      if (data.success) {
        setNotifications(previous =>
          previous.map(notification => ({
            ...notification,
            isRead: true
          }))
        );

        setUnreadCount(0);
      }
    } catch (error) {
      console.error("Mark all read error:", error);
    }
  };

  const clearNotifications = async () => {
    if (!window.confirm("Clear all notification history?")) {
      return;
    }

    const token = localStorage.getItem("token");

    try {
      const response = await fetch(
        `${API_URL}/api/notifications`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await response.json();

      if (data.success) {
        setNotifications([]);
        setUnreadCount(0);
      }
    } catch (error) {
      console.error("Clear notifications error:", error);
    }
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case "wicket":
        return <AlertTriangle size={19} className="text-red-400" />;

      case "four":
        return <Zap size={19} className="text-emerald-400" />;

      case "six":
        return <Zap size={19} className="text-yellow-400" />;

      case "innings_break":
        return <Clock size={19} className="text-blue-400" />;

      case "match_result":
        return <Trophy size={19} className="text-yellow-400" />;

      default:
        return <Bell size={19} className="text-slate-400" />;
    }
  };

  const formatTime = (date) => {
    if (!date) return "";

    return new Date(date).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  // MAIN NAVIGATION LINKS
  const navLinks = [
    { to: "/", label: "Home", icon: Activity },
    { to: "/live", label: "Live Matches", icon: Activity },
    { to: "/analytics", label: "Analytics", icon: BarChart3 },
    { to: "/players", label: "Players", icon: Users },
    { to: "/predictions", label: "Predictions", icon: Target },
    { to: "/leaderboard", label: "Leaderboard", icon: Trophy },
    { to: "/chat", label: "Fan Chat", icon: MessageCircle },
    { to: "/ask-ai", label: "Ask AI", icon: BrainCircuit },
    { to: "/ai-prediction", label: "AI Prediction", icon: Target },

    ...(loggedIn && isAdmin
      ? [{ to: "/admin", label: "Admin Dashboard", icon: ShieldCheck }]
      : [])
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#080f1c]/95 backdrop-blur-xl">

      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 md:px-8">

        {/* LOGO */}
        <Link
          to="/"
          onClick={closeMobileMenu}
          className="flex items-center gap-3"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500 text-2xl shadow-lg shadow-emerald-500/20">
            🏏
          </div>

          <div>
            <h1 className="text-xl font-black tracking-tight text-white">
              KRIKBUZZ<span className="text-emerald-400"> LIVE</span>
            </h1>

            <p className="text-[10px] font-semibold tracking-[3px] text-slate-500">
              CRICKET. CONNECTED.
            </p>
          </div>
        </Link>

        {/* DESKTOP NAVIGATION */}
        <nav className="hidden items-center gap-4 lg:flex">
          {navLinks.map(link => {
            const Icon = link.icon;

            return (
              <Link
                key={link.to}
                to={link.to}
                className={`flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold transition ${
                  link.to === "/ai-prediction"
                    ? "text-purple-400 hover:text-purple-300"
                    : link.to === "/admin"
                    ? "text-amber-400 hover:text-amber-300"
                    : link.to === "/"
                    ? "text-emerald-400 hover:text-emerald-300"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {Icon && <Icon size={15} />}
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* AUTH AND NOTIFICATIONS */}
        <div className="hidden items-center gap-3 md:flex">

          {loggedIn ? (
            <>
              <div className="relative" ref={notificationRef}>

                <button
                  onClick={() => {
                    setNotificationOpen(!notificationOpen);
                    if (!notificationOpen) fetchNotifications();
                  }}
                  className="relative rounded-xl border border-white/10 p-3 text-white transition hover:bg-white/10"
                  aria-label="Notifications"
                >
                  <Bell size={20} />

                  {unreadCount > 0 && (
                    <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-black text-white">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </button>

                {notificationOpen && (
                  <div className="absolute right-0 top-14 z-[100] w-[350px] overflow-hidden rounded-2xl border border-white/10 bg-[#101b2c] shadow-2xl sm:w-[400px]">

                    <div className="flex items-center justify-between border-b border-white/10 p-4">
                      <div>
                        <h3 className="font-bold text-white">
                          Notifications
                        </h3>

                        <p className="text-xs text-slate-400">
                          {unreadCount} unread notifications
                        </p>
                      </div>

                      <button
                        onClick={fetchNotifications}
                        className="text-xs font-semibold text-emerald-400 hover:text-emerald-300"
                      >
                        Refresh
                      </button>
                    </div>

                    <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                      <button
                        onClick={markAllAsRead}
                        disabled={unreadCount === 0}
                        className="flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300 disabled:opacity-40"
                      >
                        <CheckCheck size={15} />
                        Mark all read
                      </button>

                      <button
                        onClick={clearNotifications}
                        disabled={notifications.length === 0}
                        className="flex items-center gap-1 text-xs font-semibold text-red-400 hover:text-red-300 disabled:opacity-40"
                      >
                        <Trash2 size={14} />
                        Clear all
                      </button>
                    </div>

                    <div className="max-h-[420px] overflow-y-auto">
                      {notificationLoading ? (
                        <p className="p-6 text-center text-sm text-slate-400">
                          Loading notifications...
                        </p>
                      ) : notifications.length === 0 ? (
                        <div className="p-8 text-center">
                          <Bell size={30} className="mx-auto mb-3 text-slate-500" />

                          <p className="font-semibold text-white">
                            No notifications
                          </p>

                          <p className="mt-1 text-xs text-slate-400">
                            Match updates will appear here.
                          </p>
                        </div>
                      ) : (
                        notifications.map(notification => (
                          <div
                            key={notification._id}
                            className={`flex gap-3 border-b border-white/5 p-4 transition hover:bg-white/5 ${
                              !notification.isRead ? "bg-emerald-500/5" : ""
                            }`}
                          >
                            <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/5">
                              {getNotificationIcon(notification.type)}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-sm font-bold text-white">
                                  {notification.title}
                                </p>

                                {!notification.isRead && (
                                  <Circle
                                    size={8}
                                    fill="currentColor"
                                    className="shrink-0 text-emerald-400"
                                  />
                                )}
                              </div>

                              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                                {notification.message}
                              </p>

                              <div className="mt-2 flex items-center justify-between gap-2">
                                <span className="text-[10px] text-slate-500">
                                  {formatTime(notification.createdAt)}
                                </span>

                                {!notification.isRead && (
                                  <button
                                    onClick={() => markAsRead(notification._id)}
                                    className="flex items-center gap-1 text-[10px] font-semibold text-emerald-400 hover:text-emerald-300"
                                  >
                                    <Check size={12} />
                                    Mark read
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="border-t border-white/10 p-3 text-center">
                      <p className="text-[10px] text-slate-500">
                        KRIKBUZZ LIVE • MATCH ALERTS
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <Link
                to="/profile"
                className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/5"
              >
                <UserCircle size={18} className="text-emerald-400" />
                Profile
              </Link>

              <button
                onClick={handleLogout}
                className="flex items-center gap-2 rounded-xl border border-red-500/30 px-4 py-2.5 text-sm font-semibold text-red-400 transition hover:bg-red-500/10"
              >
                <LogOut size={17} />
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/5"
              >
                Login
              </Link>

              <Link
                to="/signup"
                className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>

        {/* MOBILE MENU BUTTON */}
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="rounded-lg border border-white/10 p-2 text-white md:hidden"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X size={23} /> : <Menu size={23} />}
        </button>
      </div>

      {/* MOBILE NAVIGATION */}
      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#080f1c] px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-2">

            {navLinks.map(link => {
              const Icon = link.icon;

              return (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={closeMobileMenu}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                    link.to === "/ai-prediction"
                      ? "bg-purple-500/10 text-purple-400"
                      : link.to === "/admin"
                      ? "bg-amber-500/10 text-amber-400"
                      : "text-slate-300 hover:bg-white/5"
                  }`}
                >
                  {Icon && <Icon size={18} />}
                  {link.label}
                </Link>
              );
            })}

            {loggedIn ? (
              <>
                <button
                  onClick={() => {
                    setNotificationOpen(!notificationOpen);
                    fetchNotifications();
                  }}
                  className="flex items-center gap-3 rounded-xl px-4 py-3 text-left text-slate-300 hover:bg-white/5"
                >
                  <Bell size={18} />
                  Notifications

                  {unreadCount > 0 && (
                    <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notificationOpen && (
                  <div className="rounded-xl border border-white/10 bg-[#101b2c] p-3">
                    <div className="mb-3 flex justify-between">
                      <span className="font-bold text-white">
                        Notifications
                      </span>

                      <button
                        onClick={markAllAsRead}
                        className="text-xs text-emerald-400"
                      >
                        Mark all read
                      </button>
                    </div>

                    <div className="max-h-72 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="p-4 text-center text-xs text-slate-400">
                          No notifications
                        </p>
                      ) : (
                        notifications.map(notification => (
                          <div
                            key={notification._id}
                            className="border-b border-white/5 py-3"
                          >
                            <div className="flex gap-2">
                              {getNotificationIcon(notification.type)}

                              <div className="flex-1">
                                <p className="text-sm font-bold text-white">
                                  {notification.title}
                                </p>

                                <p className="mt-1 text-xs text-slate-400">
                                  {notification.message}
                                </p>

                                {!notification.isRead && (
                                  <button
                                    onClick={() => markAsRead(notification._id)}
                                    className="mt-2 text-xs text-emerald-400"
                                  >
                                    Mark read
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <button
                      onClick={clearNotifications}
                      className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-red-500/10 py-2 text-xs text-red-400"
                    >
                      <Trash2 size={14} />
                      Clear history
                    </button>
                  </div>
                )}

                <Link
                  to="/profile"
                  onClick={closeMobileMenu}
                  className="flex items-center gap-3 rounded-xl px-4 py-3 text-slate-300 hover:bg-white/5"
                >
                  <UserCircle size={18} />
                  Profile
                </Link>

                <button
                  onClick={handleLogout}
                  className="flex items-center gap-3 rounded-xl px-4 py-3 text-left text-red-400 hover:bg-red-500/10"
                >
                  <LogOut size={18} />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={closeMobileMenu}
                  className="rounded-xl px-4 py-3 text-slate-300 hover:bg-white/5"
                >
                  Login
                </Link>

                <Link
                  to="/signup"
                  onClick={closeMobileMenu}
                  className="rounded-xl bg-emerald-500 px-4 py-3 font-bold text-slate-950"
                >
                  Sign Up
                </Link>
              </>
            )}
          </nav>
        </div>
      )}

    </header>
  );
}

export default Navbar;
