
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { User, Mail, Lock, Eye, EyeOff } from "lucide-react";
import { API_BASE } from "../config/api";

const API_URL = `${API_BASE}/api/auth`;

function Signup() {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSignup = async (e) => {
    e.preventDefault();

    if (loading) return;

    setError("");
    setSuccess("");

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setError("Name must contain at least 2 characters");
      return;
    }

    if (!cleanEmail) {
      setError("Please enter your email address");
      return;
    }

    if (password.length < 6) {
      setError("Password must contain at least 6 characters");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/signup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          password
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Signup failed");
      }

      setSuccess("Account created successfully! Redirecting to login...");

      setTimeout(() => {
        navigate("/login", { replace: true });
      }, 1500);

    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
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

          <h2 className="text-3xl font-black">
            Create Account
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            Join Krikbuzz Live and enjoy every moment.
          </p>

          <form onSubmit={handleSignup} className="mt-8 space-y-5">

            {/* Full Name */}
            <div>
              <label className="text-sm font-semibold">
                Full Name
              </label>

              <div className="mt-2 flex items-center gap-3 rounded-xl border border-white/10 bg-[#080f1c] px-4">
                <User size={18} className="text-emerald-400" />

                <input
                  type="text"
                  placeholder="Enter your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-transparent py-4 text-sm outline-none"
                  autoComplete="name"
                  maxLength={100}
                  required
                />
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="text-sm font-semibold">
                Email Address
              </label>

              <div className="mt-2 flex items-center gap-3 rounded-xl border border-white/10 bg-[#080f1c] px-4">
                <Mail size={18} className="text-emerald-400" />

                <input
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-transparent py-4 text-sm outline-none"
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="text-sm font-semibold">
                Password
              </label>

              <div className="mt-2 flex items-center gap-3 rounded-xl border border-white/10 bg-[#080f1c] px-4">
                <Lock size={18} className="text-emerald-400" />

                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-transparent py-4 text-sm outline-none"
                  autoComplete="new-password"
                  minLength={6}
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-slate-400 hover:text-emerald-400"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <p
                role="alert"
                className="rounded-lg bg-red-500/10 p-3 text-sm text-red-400"
              >
                {error}
              </p>
            )}

            {/* Success */}
            {success && (
              <p
                role="status"
                className="rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-400"
              >
                {success}
              </p>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-emerald-500 py-4 font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Creating Account..." : "Create Account"}
            </button>

          </form>

          <p className="mt-7 text-center text-sm text-slate-400">
            Already have an account?{" "}
            <Link to="/login" className="font-bold text-emerald-400">
              Login
            </Link>
          </p>

        </div>

        <Link
          to="/"
          className="mt-6 block text-center text-sm text-slate-500 hover:text-emerald-400"
        >
          ← Back to Home
        </Link>

      </div>
    </div>
  );
}

export default Signup;
