
import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import { API_BASE } from "../config/api";

import {
  UserCircle,
  Mail,
  ShieldCheck,
  Trophy,
  CalendarDays,
  ArrowLeft,
  Pencil,
  Save,
  X,
  Lock,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Award,
  Star
} from "lucide-react";

const API_URL = `${API_BASE}/api/users`;

function Profile() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);

  const [loggingOutAll, setLoggingOutAll] = useState(false);
  const [logoutAllError, setLogoutAllError] = useState("");

  useEffect(() => {
    const fetchProfile = async () => {
      const token = localStorage.getItem("token");

      if (!token) {
        navigate("/login", { replace: true });
        return;
      }

      try {
        const response = await fetch(`${API_URL}/profile`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });

        const data = await response.json();

        if (response.status === 401) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          navigate("/login", { replace: true });
          return;
        }

        if (!response.ok) {
          throw new Error(data.message || "Unable to fetch profile");
        }

        setUser(data.user);
        setName(data.user.name);
        localStorage.setItem("user", JSON.stringify(data.user));
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [navigate]);

  const handleUpdate = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!name.trim()) {
      setError("Name cannot be empty");
      return;
    }

    const token = localStorage.getItem("token");

    setSaving(true);

    try {
      const response = await fetch(`${API_URL}/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: name.trim()
        })
      });

      const data = await response.json();

      if (response.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login", { replace: true });
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Profile update failed");
      }

      setUser(data.user);
      setName(data.user.name);
      localStorage.setItem("user", JSON.stringify(data.user));

      setEditing(false);
      setSuccess("Profile updated successfully!");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const cancelEdit = () => {
    setName(user.name);
    setEditing(false);
    setError("");
    setSuccess("");
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();

    setPasswordError("");
    setPasswordMessage("");

    if (newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match");
      return;
    }

    const token = localStorage.getItem("token");

    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    setChangingPassword(true);

    try {
      const response = await fetch(`${API_URL}/change-password`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword
        })
      });

      const data = await response.json();

      if (response.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login", { replace: true });
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Password change failed");
      }

      localStorage.removeItem("token");
      localStorage.removeItem("user");

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      navigate("/login", { replace: true });
    } catch (err) {
      setPasswordError(err.message);
    } finally {
      setChangingPassword(false);
    }
  };

  const handleLogoutAllDevices = async () => {
    const confirmed = window.confirm(
      "Are you sure? This will log out your account from all devices."
    );

    if (!confirmed) return;

    setLogoutAllError("");

    const token = localStorage.getItem("token");

    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    setLoggingOutAll(true);

    try {
      const response = await fetch(`${API_URL}/logout-all`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (response.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login", { replace: true });
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to logout from all devices"
        );
      }

      localStorage.removeItem("token");
      localStorage.removeItem("user");

      navigate("/login", { replace: true });
    } catch (err) {
      setLogoutAllError(err.message);
    } finally {
      setLoggingOutAll(false);
    }
  };

  // Fan level based on existing points
  const points = Math.max(0, Number(user?.points) || 0);

  let level = "Rookie";
  let levelFloor = 0;
  let nextLevelPoints = 100;

  if (points >= 1000) {
    level = "Legend";
    levelFloor = 1000;
    nextLevelPoints = 1000;
  } else if (points >= 500) {
    level = "Expert";
    levelFloor = 500;
    nextLevelPoints = 1000;
  } else if (points >= 100) {
    level = "Pro";
    levelFloor = 100;
    nextLevelPoints = 500;
  }

  const progress = points >= 1000
    ? 100
    : Math.min(
        100,
        Math.max(
          0,
          ((points - levelFloor) / (nextLevelPoints - levelFloor)) * 100
        )
      );

  const badges = [
    {
      title: "100 Point Club",
      description: "Earn 100 fan points",
      required: 100
    },
    {
      title: "500 Point Club",
      description: "Earn 500 fan points",
      required: 500
    },
    {
      title: "Legend Fan",
      description: "Earn 1000 fan points",
      required: 1000
    }
  ];

  return (
    <div className="min-h-screen bg-[#080f1c] text-white">
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 py-12">

        <Link
          to="/live"
          className="mb-8 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-emerald-400"
        >
          <ArrowLeft size={17} />
          Back to Live Match
        </Link>

        <h1 className="mb-2 text-3xl font-black">
          My Profile
        </h1>

        <p className="mb-8 text-slate-400">
          Manage your Krikbuzz Live account.
        </p>

        {loading ? (
          <p className="text-emerald-400">Loading profile...</p>
        ) : error && !user ? (
          <p className="rounded-xl bg-red-500/10 p-4 text-red-400">
            {error}
          </p>
        ) : user ? (
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#111d30]">

            {/* Profile Header */}
            <div className="flex flex-col items-center border-b border-white/10 bg-[#14243a] px-6 py-10">

              <div className="mb-4 flex h-24 w-24 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                <UserCircle size={65} />
              </div>

              <h2 className="text-2xl font-black">
                {user.name}
              </h2>

              <p className="mt-2 text-sm text-slate-400">
                {user.role === "admin" ? "Administrator" : "Cricket Fan"}
              </p>

              {!editing && (
                <button
                  onClick={() => {
                    setError("");
                    setSuccess("");
                    setEditing(true);
                  }}
                  className="mt-5 flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400"
                >
                  <Pencil size={16} />
                  Edit Profile
                </button>
              )}
            </div>

            <div className="grid gap-5 p-6 md:grid-cols-2">

              {/* Edit Profile */}
              {editing && (
                <div className="rounded-xl border border-emerald-500/30 bg-[#080f1c] p-5 md:col-span-2">
                  <form onSubmit={handleUpdate}>
                    <label className="mb-2 block text-sm font-semibold">
                      Update Your Name
                    </label>

                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={60}
                      required
                      className="w-full rounded-xl border border-white/10 bg-[#111d30] px-4 py-3 text-white outline-none focus:border-emerald-400"
                      placeholder="Enter your name"
                    />

                    <div className="mt-4 flex gap-3">
                      <button
                        type="submit"
                        disabled={saving}
                        className="flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                      >
                        <Save size={16} />
                        {saving ? "Saving..." : "Save Changes"}
                      </button>

                      <button
                        type="button"
                        onClick={cancelEdit}
                        className="flex items-center gap-2 rounded-xl border border-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/5"
                      >
                        <X size={16} />
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {error && (
                <p className="rounded-xl bg-red-500/10 p-4 text-red-400 md:col-span-2">
                  {error}
                </p>
              )}

              {success && (
                <p className="rounded-xl bg-emerald-500/10 p-4 text-emerald-400 md:col-span-2">
                  {success}
                </p>
              )}

              {/* Email */}
              <div className="rounded-xl border border-white/10 bg-[#080f1c] p-5">
                <div className="mb-3 flex items-center gap-3 text-emerald-400">
                  <Mail size={20} />
                  <span className="text-sm font-semibold">Email Address</span>
                </div>
                <p className="break-all text-white">{user.email}</p>
              </div>

              {/* Role */}
              <div className="rounded-xl border border-white/10 bg-[#080f1c] p-5">
                <div className="mb-3 flex items-center gap-3 text-emerald-400">
                  <ShieldCheck size={20} />
                  <span className="text-sm font-semibold">Account Role</span>
                </div>
                <p className="capitalize text-white">{user.role}</p>
              </div>

              {/* Points */}
              <div className="rounded-xl border border-white/10 bg-[#080f1c] p-5">
                <div className="mb-3 flex items-center gap-3 text-emerald-400">
                  <Trophy size={20} />
                  <span className="text-sm font-semibold">Fan Points</span>
                </div>
                <p className="text-3xl font-black text-white">
                  {points}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Earn points through match predictions.
                </p>
              </div>

              {/* Fan Level */}
              <div className="rounded-xl border border-emerald-500/30 bg-[#080f1c] p-5">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-3 text-emerald-400">
                    <Star size={20} />
                    <span className="text-sm font-semibold">Fan Level</span>
                  </div>
                  <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-sm font-bold text-emerald-400">
                    {level}
                  </span>
                </div>

                <div className="mb-2 flex justify-between text-xs text-slate-400">
                  <span>{points} points</span>
                  <span>
                    {points >= 1000
                      ? "Maximum level"
                      : `${nextLevelPoints - points} points to next level`}
                  </span>
                </div>

                <div
                  className="h-3 overflow-hidden rounded-full bg-slate-700"
                  role="progressbar"
                  aria-valuenow={Math.round(progress)}
                  aria-valuemin="0"
                  aria-valuemax="100"
                  aria-label="Fan level progress"
                >
                  <div
                    className="h-full rounded-full bg-emerald-400 transition-all duration-500"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              {/* Achievement Badges */}
              <div className="rounded-xl border border-white/10 bg-[#080f1c] p-5 md:col-span-2">
                <div className="mb-5 flex items-center gap-3">
                  <Award size={22} className="text-emerald-400" />
                  <div>
                    <h3 className="font-bold">Achievement Badges</h3>
                    <p className="text-xs text-slate-400">
                      Unlock badges by earning fan points.
                    </p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  {badges.map((badge) => {
                    const earned = points >= badge.required;

                    return (
                      <div
                        key={badge.title}
                        className={`rounded-xl border p-4 text-center ${
                          earned
                            ? "border-emerald-500/40 bg-emerald-500/10"
                            : "border-white/10 bg-[#111d30] opacity-60"
                        }`}
                      >
                        <div className={`mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full ${
                          earned
                            ? "bg-emerald-500/20 text-emerald-400"
                            : "bg-slate-700 text-slate-400"
                        }`}>
                          <Trophy size={24} />
                        </div>

                        <h4 className="text-sm font-bold">
                          {badge.title}
                        </h4>

                        <p className="mt-1 text-xs text-slate-400">
                          {badge.description}
                        </p>

                        <p className={`mt-3 text-xs font-bold ${
                          earned ? "text-emerald-400" : "text-slate-500"
                        }`}>
                          {earned ? "UNLOCKED" : `${badge.required} points needed`}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Joined Date */}
              <div className="rounded-xl border border-white/10 bg-[#080f1c] p-5">
                <div className="mb-3 flex items-center gap-3 text-emerald-400">
                  <CalendarDays size={20} />
                  <span className="text-sm font-semibold">Joined Date</span>
                </div>
                <p className="text-white">
                  {user.createdAt
                    ? new Date(user.createdAt).toLocaleDateString()
                    : "Not available"}
                </p>
              </div>

              {/* Change Password */}
              <div className="rounded-xl border border-emerald-500/30 bg-[#080f1c] p-6 md:col-span-2">
                <div className="mb-6 flex items-center gap-3">
                  <div className="rounded-xl bg-emerald-500/15 p-3 text-emerald-400">
                    <KeyRound size={24} />
                  </div>

                  <div>
                    <h3 className="text-xl font-bold">
                      Change Password
                    </h3>
                    <p className="text-sm text-slate-400">
                      Update your account password.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleChangePassword} className="space-y-4">
                  <div>
                    <label className="mb-2 block text-sm font-semibold">
                      Current Password
                    </label>

                    <div className="relative">
                      <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />

                      <input
                        type={showPasswords ? "text" : "password"}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        required
                        autoComplete="current-password"
                        className="w-full rounded-xl border border-white/10 bg-[#111d30] py-3 pl-11 pr-12 text-white outline-none focus:border-emerald-400"
                        placeholder="Enter current password"
                      />

                      <button
                        type="button"
                        onClick={() => setShowPasswords(!showPasswords)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-emerald-400"
                        aria-label={showPasswords ? "Hide passwords" : "Show passwords"}
                      >
                        {showPasswords ? <EyeOff size={19} /> : <Eye size={19} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold">
                      New Password
                    </label>

                    <input
                      type={showPasswords ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      className="w-full rounded-xl border border-white/10 bg-[#111d30] px-4 py-3 text-white outline-none focus:border-emerald-400"
                      placeholder="Enter new password (minimum 6 characters)"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold">
                      Confirm New Password
                    </label>

                    <input
                      type={showPasswords ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      autoComplete="new-password"
                      className="w-full rounded-xl border border-white/10 bg-[#111d30] px-4 py-3 text-white outline-none focus:border-emerald-400"
                      placeholder="Confirm new password"
                    />
                  </div>

                  {passwordError && (
                    <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-400">
                      {passwordError}
                    </p>
                  )}

                  {passwordMessage && (
                    <p className="rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-400">
                      {passwordMessage}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={changingPassword}
                    className="flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                  >
                    <Lock size={17} />
                    {changingPassword ? "Changing Password..." : "Change Password"}
                  </button>
                </form>
              </div>

              {/* Logout All Devices */}
              <div className="rounded-xl border border-red-500/30 bg-[#080f1c] p-6 md:col-span-2">
                <div className="mb-4 flex items-center gap-3">
                  <div className="rounded-xl bg-red-500/15 p-3 text-red-400">
                    <LogOut size={24} />
                  </div>

                  <div>
                    <h3 className="text-xl font-bold">
                      Logout from All Devices
                    </h3>
                    <p className="text-sm text-slate-400">
                      Sign out your account from every device and browser.
                    </p>
                  </div>
                </div>

                <p className="mb-5 text-sm text-slate-400">
                  All existing login sessions will become invalid. You will
                  need to log in again.
                </p>

                {logoutAllError && (
                  <p className="mb-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-400">
                    {logoutAllError}
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleLogoutAllDevices}
                  disabled={loggingOutAll}
                  className="flex items-center gap-2 rounded-xl bg-red-500 px-6 py-3 font-bold text-white hover:bg-red-600 disabled:opacity-50"
                >
                  <LogOut size={18} />
                  {loggingOutAll
                    ? "Logging out..."
                    : "Logout from All Devices"}
                </button>
              </div>

            </div>
          </div>
        ) : null}

      </main>
    </div>
  );
}

export default Profile;

