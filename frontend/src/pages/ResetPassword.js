
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Lock, Eye, EyeOff, ArrowLeft } from "lucide-react";
import { API_BASE } from "../config/api";

const API_URL = `${API_BASE}/api/auth`;

function ResetPassword() {
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleReset = async (e) => {
    e.preventDefault();

    setError("");

    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    const resetToken = sessionStorage.getItem("passwordResetToken");

    if (!resetToken) {
      setError("Reset session expired. Please request a new OTP.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/reset-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          resetToken,
          newPassword,
          confirmPassword
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Password reset failed");
      }

      sessionStorage.removeItem("passwordResetToken");
      sessionStorage.removeItem("resetEmail");

      alert("Password reset successfully! Please login.");

      navigate("/login", { replace: true });

    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080f1c] flex items-center justify-center px-4 py-10 text-white">
      <div className="w-full max-w-md">

        <Link to="/" className="block text-center mb-8">
          <div className="text-4xl">🏏</div>
          <h1 className="text-2xl font-black mt-2">
            KRIKBUZZ<span className="text-emerald-400"> LIVE</span>
          </h1>
          <p className="text-slate-500 text-xs mt-2">
            CRICKET. CONNECTED.
          </p>
        </Link>

        <div className="rounded-2xl border border-white/10 bg-[#111d30] p-8 shadow-2xl">

          <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-xl bg-emerald-500/10">
            <Lock size={28} className="text-emerald-400" />
          </div>

          <h2 className="text-3xl font-black">
            Reset Password
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            Create a new password for your Krikbuzz Live account.
          </p>

          <form onSubmit={handleReset} className="mt-8 space-y-5">

            <div>
              <label className="text-sm font-semibold">
                New Password
              </label>

              <div className="mt-2 flex items-center gap-3 rounded-xl border border-white/10 bg-[#080f1c] px-4">
                <Lock size={18} className="text-emerald-400" />

                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full bg-transparent py-4 text-sm outline-none"
                  required
                  minLength={6}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-slate-400"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div>
              <label className="text-sm font-semibold">
                Confirm Password
              </label>

              <div className="mt-2 flex items-center gap-3 rounded-xl border border-white/10 bg-[#080f1c] px-4">
                <Lock size={18} className="text-emerald-400" />

                <input
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full bg-transparent py-4 text-sm outline-none"
                  required
                  minLength={6}
                />

                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="text-slate-400"
                >
                  {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && (
              <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-emerald-500 py-4 font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {loading ? "Updating Password..." : "Reset Password"}
            </button>

          </form>

          <Link
            to="/login"
            className="mt-7 flex items-center justify-center gap-2 text-sm text-slate-400 hover:text-emerald-400"
          >
            <ArrowLeft size={16} />
            Back to Login
          </Link>

        </div>
      </div>
    </div>
  );
}

export default ResetPassword;
