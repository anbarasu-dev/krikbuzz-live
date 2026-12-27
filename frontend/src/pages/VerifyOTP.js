
import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ShieldCheck, Mail, ArrowLeft } from "lucide-react";
import { API_BASE } from "../config/api";

const API_URL = `${API_BASE}/api/auth`;

function VerifyOTP() {
  const navigate = useNavigate();
  const location = useLocation();

  const email =
    location.state?.email ||
    sessionStorage.getItem("resetEmail") ||
    "";

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleVerify = async (e) => {
    e.preventDefault();

    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/verify-otp`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email,
          otp
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "OTP verification failed");
      }

      sessionStorage.setItem("passwordResetToken", data.resetToken);

      navigate("/reset-password", { replace: true });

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
            <ShieldCheck size={28} className="text-emerald-400" />
          </div>

          <h2 className="text-3xl font-black">
            Verify OTP
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            Enter the 6-digit OTP sent to your email.
          </p>

          {email && (
            <p className="mt-3 flex items-center gap-2 text-sm text-emerald-400">
              <Mail size={16} />
              {email}
            </p>
          )}

          <form onSubmit={handleVerify} className="mt-8 space-y-5">

            <div>
              <label className="text-sm font-semibold">
                6-Digit OTP
              </label>

              <input
                type="text"
                inputMode="numeric"
                maxLength="6"
                pattern="[0-9]{6}"
                placeholder="Enter OTP"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#080f1c] px-4 py-4 text-center text-2xl font-bold tracking-[10px] outline-none focus:border-emerald-400"
                required
              />
            </div>

            {error && (
              <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || !email}
              className="w-full rounded-xl bg-emerald-500 py-4 font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {loading ? "Verifying..." : "Verify OTP"}
            </button>

          </form>

          <Link
            to="/forgot-password"
            className="mt-7 flex items-center justify-center gap-2 text-sm text-slate-400 hover:text-emerald-400"
          >
            <ArrowLeft size={16} />
            Back to Forgot Password
          </Link>

        </div>
      </div>
    </div>
  );
}

export default VerifyOTP;
