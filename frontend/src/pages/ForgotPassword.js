
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail, ArrowLeft } from "lucide-react";
import { API_BASE } from "../config/api";

const API_URL = `${API_BASE}/api/auth`;

function ForgotPassword() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/forgot-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ email })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to send OTP");
      }

      sessionStorage.setItem("resetEmail", email.trim().toLowerCase());

      setMessage(data.message);

      navigate("/verify-otp", {
        state: { email: email.trim().toLowerCase() }
      });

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
            <Mail size={28} className="text-emerald-400" />
          </div>

          <h2 className="text-3xl font-black">
            Forgot Password?
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            Enter your registered email address. We'll send you a password reset OTP.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">

            <div>
              <label className="text-sm font-semibold">
                Email Address
              </label>

              <div className="mt-2 flex items-center gap-3 rounded-xl border border-white/10 bg-[#080f1c] px-4">
                <Mail size={18} className="text-emerald-400" />

                <input
                  type="email"
                  placeholder="Enter your registered email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-transparent py-4 text-sm outline-none"
                  required
                />
              </div>
            </div>

            {error && (
              <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-400">
                {error}
              </p>
            )}

            {message && (
              <p className="rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-400">
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-emerald-500 py-4 font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {loading ? "Sending OTP..." : "Send OTP"}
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

export default ForgotPassword;
