
import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Lock, Mail, Eye, EyeOff } from "lucide-react";
import { API_BASE } from "../config/api";

const API_URL = `${API_BASE}/api/auth`;

function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState("");

  // Verify existing login session
  useEffect(() => {
    let isActive = true;

    const verifyLogin = async () => {
      const token = localStorage.getItem("token");

      if (!token) {
        if (isActive) {
          setCheckingSession(false);
        }
        return;
      }

      try {
        const response = await fetch(`${API_URL}/me`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });

        if (!isActive) return;

        if (response.ok) {
          navigate("/live", { replace: true });
        } else {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
        }

      } catch (error) {
        console.error("Login verification failed:", error);
      } finally {
        if (isActive) {
          setCheckingSession(false);
        }
      }
    };

    verifyLogin();

    return () => {
      isActive = false;
    };
  }, [navigate]);

  // Handle login
  const handleLogin = async (e) => {
    e.preventDefault();

    if (loading || checkingSession) return;

    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email: email.trim(),
          password
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Login failed");
      }

      if (!data.token) {
        throw new Error("Login token was not received");
      }

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));

      navigate("/live", { replace: true });

    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  // Session checking screen
  if (checkingSession) {
    return (
      <div className="min-h-screen bg-[#080f1c] flex items-center justify-center text-white">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-white/10 border-t-emerald-400" />

          <p className="mt-4 text-sm text-slate-400">
            Checking your session...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#080f1c] flex items-center justify-center px-4 py-10 text-white">

      <div className="w-full max-w-md">

        {/* Logo */}
        <Link to="/" className="block text-center mb-8">

          <div className="text-4xl">
            🏏
          </div>

          <h1 className="text-2xl font-black mt-2">
            KRIKBUZZ
            <span className="text-emerald-400"> LIVE</span>
          </h1>

          <p className="text-slate-500 text-xs mt-2">
            CRICKET. CONNECTED.
          </p>

        </Link>

        {/* Login Card */}
        <div className="rounded-2xl border border-white/10 bg-[#111d30] p-8 shadow-2xl">

          <h2 className="text-3xl font-black">
            Welcome Back!
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            Login to continue your cricket experience.
          </p>

          <form
            onSubmit={handleLogin}
            className="mt-8 space-y-5"
          >

            {/* Email */}
            <div>

              <label className="text-sm font-semibold">
                Email Address
              </label>

              <div className="mt-2 flex items-center gap-3 rounded-xl border border-white/10 bg-[#080f1c] px-4">

                <Mail
                  size={18}
                  className="text-emerald-400"
                />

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

                <Lock
                  size={18}
                  className="text-emerald-400"
                />

                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-transparent py-4 text-sm outline-none"
                  autoComplete="current-password"
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-slate-400 hover:text-emerald-400"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword
                    ? <EyeOff size={18} />
                    : <Eye size={18} />
                  }
                </button>

              </div>

              {/* Forgot Password */}
              <div className="mt-3 text-right">

                <Link
                  to="/forgot-password"
                  className="text-sm font-semibold text-emerald-400 hover:text-emerald-300"
                >
                  Forgot Password?
                </Link>

              </div>

            </div>

            {/* Error */}
            {error && (
              <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-400">
                {error}
              </p>
            )}

            {/* Login Button */}
            <button
              type="submit"
              disabled={loading || checkingSession}
              className="w-full rounded-xl bg-emerald-500 py-4 font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Logging in..." : "Login"}
            </button>

          </form>

          {/* Signup Link */}
          <p className="mt-7 text-center text-sm text-slate-400">

            Don't have an account?{" "}

            <Link
              to="/signup"
              className="font-bold text-emerald-400 hover:text-emerald-300"
            >
              Sign Up
            </Link>

          </p>

        </div>

        {/* Back Home */}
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

export default Login;
