
import React from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import MatchCard from "../components/MatchCard";
import StatCard from "../components/StatCard";

import {
  Activity,
  Users,
  Trophy,
  BrainCircuit,
  MessageCircle,
  Zap,
  ArrowUpRight,
  ChevronRight,
  Radio,
  Target,
  Sparkles,
  BarChart3
} from "lucide-react";

function Home() {
  const features = [
    {
      icon: Activity,
      title: "Live Ball-by-Ball",
      description: "Follow every delivery with instant score updates and detailed commentary.",
      link: "/live"
    },
    {
      icon: Trophy,
      title: "Smart Predictions",
      description: "Predict the next over's runs and earn points for accurate predictions.",
      link: "/predictions"
    },
    {
      icon: Users,
      title: "Fan Community",
      description: "Connect with cricket fans and share your match reactions in real time.",
      link: "/chat"
    },
    {
      icon: BrainCircuit,
      title: "AI Match Assistant",
      description: "Ask questions about match statistics and get answers grounded in match data.",
      link: "/ask-ai"
    },
    {
      icon: Target,
      title: "AI Match Prediction",
      description: "Discover AI-powered winner predictions, team analysis and estimated winning chances.",
      link: "/ai-prediction"
    },
    {
      icon: BarChart3,
      title: "Match Analytics",
      description: "Explore detailed batting and bowling statistics, run-rate graphs, score progression and wicket analysis.",
      link: "/analytics"
    }
  ];

  return (
    <div className="min-h-screen bg-[#080f1c] text-white">

      <Navbar />

      {/* LIVE TICKER */}
      <div className="border-b border-white/5 bg-[#0d1929]">
        <div className="mx-auto flex max-w-7xl items-center gap-3 overflow-hidden px-4 py-3 md:px-8">
          <span className="flex shrink-0 items-center gap-2 rounded-md bg-red-500/10 px-3 py-1 text-[10px] font-black tracking-widest text-red-400">
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500"></span>
            DEMO LIVE
          </span>

          <p className="truncate text-xs text-slate-400">
            Welcome to Krikbuzz Live — Your cricket experience starts here.
          </p>

          <span className="ml-auto hidden shrink-0 text-xs text-slate-500 sm:block">
            ALWAYS IN THE GAME
          </span>
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-4 py-10 md:px-8 md:py-16">

        {/* HERO SECTION */}
        <section className="grid items-center gap-12 lg:grid-cols-2">

          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-4 py-2">
              <Zap size={15} className="text-emerald-400" />
              <span className="text-xs font-bold tracking-wide text-emerald-400">
                THE FUTURE OF LIVE CRICKET
              </span>
            </div>

            <h1 className="max-w-2xl text-5xl font-black leading-tight tracking-tight md:text-7xl">
              Every Ball.
              <br />
              Every Moment.
              <br />
              <span className="bg-gradient-to-r from-emerald-300 to-green-500 bg-clip-text text-transparent">
                Every Fan.
              </span>
            </h1>

            <p className="mt-7 max-w-xl text-base leading-8 text-slate-400 md:text-lg">
              Experience cricket like never before. Follow live scores,
              predict match moments, connect with fans and explore
              cricket with the power of AI.
            </p>

            <div className="mt-9 flex flex-wrap gap-4">
              <Link
                to="/live"
                className="flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-4 font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:-translate-y-1 hover:bg-emerald-400"
              >
                <Radio size={18} />
                Explore Live Match
              </Link>

              <Link
                to="/ask-ai"
                className="flex items-center gap-2 rounded-xl border border-white/10 px-6 py-4 font-semibold text-white transition hover:border-emerald-500/40 hover:bg-white/5"
              >
                <BrainCircuit size={18} />
                Ask AI
              </Link>
            </div>

            <div className="mt-10 flex items-center gap-4">
              <div className="flex -space-x-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#080f1c] bg-blue-500 text-xs font-bold">C</div>
                <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#080f1c] bg-emerald-500 text-xs font-bold">R</div>
                <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#080f1c] bg-orange-500 text-xs font-bold">F</div>
              </div>

              <p className="text-xs text-slate-400">
                Built for cricket fans, by cricket lovers.
              </p>
            </div>
          </div>

          {/* MATCH CARD */}
          <div className="relative">
            <div className="absolute -inset-5 rounded-full bg-emerald-500/10 blur-3xl"></div>
            <div className="relative">
              <MatchCard />
            </div>
          </div>

        </section>

        {/* AI PREDICTION FEATURE BANNER */}
        <section className="mt-20 overflow-hidden rounded-3xl border border-purple-500/30 bg-gradient-to-br from-purple-950/80 via-[#171c3b] to-[#111d30] p-8 md:p-12">

          <div className="grid items-center gap-8 md:grid-cols-2">

            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-purple-500/15 px-4 py-2 text-xs font-bold text-purple-300">
                <Sparkles size={16} />
                AI POWERED PREDICTION
              </div>

              <h2 className="mt-6 text-3xl font-black leading-tight md:text-5xl">
                Who will win?
                <span className="block text-purple-400">
                  Let AI Analyze.
                </span>
              </h2>

              <p className="mt-5 max-w-lg text-sm leading-7 text-slate-300">
                Select a live cricket match and let Krikbuzz AI
                analyze the scorecard, batting performance,
                bowling performance and possible winning chances.
              </p>

              <Link
                to="/ai-prediction"
                className="mt-8 inline-flex items-center gap-2 rounded-xl bg-purple-500 px-6 py-4 font-bold text-white transition hover:bg-purple-400 hover:-translate-y-1"
              >
                <Target size={19} />
                Predict Match
                <ArrowUpRight size={18} />
              </Link>
            </div>

            <div className="flex justify-center">
              <div className="flex h-48 w-48 items-center justify-center rounded-full border border-purple-400/30 bg-purple-400/10 shadow-[0_0_80px_rgba(168,85,247,0.15)] md:h-64 md:w-64">
                <div className="flex h-32 w-32 items-center justify-center rounded-full bg-purple-500/15 md:h-44 md:w-44">
                  <Trophy size={85} className="text-purple-300" strokeWidth={1.2} />
                </div>
              </div>
            </div>

          </div>
        </section>

        {/* STATISTICS */}
        <section className="mt-24">
          <div className="mb-8">
            <p className="text-xs font-bold uppercase tracking-[3px] text-emerald-400">
              The Experience
            </p>

            <h2 className="mt-3 text-3xl font-black md:text-4xl">
              Cricket, beyond the scoreboard.
            </h2>

            <p className="mt-3 text-sm text-slate-400">
              Everything you need to stay connected to the game.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              icon={Activity}
              title="Live Experience"
              value="24/7"
              description="Always-live demo match simulation"
            />

            <StatCard
              icon={Zap}
              title="Real-time Updates"
              value="< 1s"
              description="Target delivery broadcast latency"
            />

            <StatCard
              icon={Users}
              title="Fan Community"
              value="50+"
              description="Concurrent client test target"
            />

            <StatCard
              icon={Trophy}
              title="Predictions"
              value="10 PTS"
              description="Points for a correct prediction"
            />
          </div>

          <p className="mt-3 text-xs text-slate-600">
            These are project targets and feature descriptions, not verified live performance metrics.
          </p>
        </section>

        {/* FEATURES */}
        <section className="mt-24">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[3px] text-emerald-400">
                Discover Krikbuzz
              </p>

              <h2 className="mt-3 text-3xl font-black md:text-4xl">
                One platform. Every passion.
              </h2>
            </div>
          </div>

          <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, index) => {
              const Icon = feature.icon;
              const isAI = feature.link === "/ai-prediction";
              const isAnalytics = feature.link === "/analytics";

              return (
                <Link
                  key={index}
                  to={feature.link}
                  className={`group rounded-2xl border p-6 transition duration-300 hover:-translate-y-2 ${
                    isAI
                      ? "border-purple-500/30 bg-purple-950/20 hover:border-purple-400/60 hover:bg-purple-950/40"
                      : isAnalytics
                      ? "border-blue-500/30 bg-blue-950/20 hover:border-blue-400/60 hover:bg-blue-950/40"
                      : "border-white/10 bg-[#111d30] hover:border-emerald-500/40 hover:bg-[#15243a]"
                  }`}
                >
                  <div className={`flex h-12 w-12 items-center justify-center rounded-xl transition ${
                    isAI
                      ? "bg-purple-500/10 text-purple-400 group-hover:bg-purple-500 group-hover:text-white"
                      : isAnalytics
                      ? "bg-blue-500/10 text-blue-400 group-hover:bg-blue-500 group-hover:text-white"
                      : "bg-emerald-500/10 text-emerald-400 group-hover:bg-emerald-500 group-hover:text-slate-950"
                  }`}>
                    <Icon size={24} />
                  </div>

                  <h3 className="mt-6 text-lg font-bold text-white">
                    {feature.title}
                  </h3>

                  <p className="mt-3 min-h-20 text-sm leading-7 text-slate-400">
                    {feature.description}
                  </p>

                  <div className={`mt-5 flex items-center gap-2 text-sm font-bold ${
                    isAI
                      ? "text-purple-400"
                      : isAnalytics
                      ? "text-blue-400"
                      : "text-emerald-400"
                  }`}>
                    Explore Feature
                    <ChevronRight size={17} className="transition group-hover:translate-x-1" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* AI ASSISTANT BANNER */}
        <section className="mt-24 overflow-hidden rounded-3xl border border-emerald-500/20 bg-gradient-to-br from-[#102c29] via-[#102238] to-[#111d30] p-8 md:p-12">

          <div className="grid items-center gap-8 md:grid-cols-2">

            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-400">
                <BrainCircuit size={16} />
                POWERED BY AI
              </div>

              <h2 className="mt-6 text-3xl font-black leading-tight md:text-5xl">
                Meet your new
                <span className="block text-emerald-400">
                  Cricket Assistant.
                </span>
              </h2>

              <p className="mt-5 max-w-lg text-sm leading-7 text-slate-400">
                Ask about top scorers, wickets, run rates and match
                situations. Get answers based on verified match data.
              </p>

              <Link
                to="/ask-ai"
                className="mt-8 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-4 font-bold text-slate-950 transition hover:bg-emerald-400"
              >
                Try Ask the Match
                <ArrowUpRight size={18} />
              </Link>
            </div>

            <div className="flex justify-center">
              <div className="flex h-48 w-48 items-center justify-center rounded-full border border-emerald-400/20 bg-emerald-400/5 shadow-[0_0_80px_rgba(16,185,129,0.12)] md:h-64 md:w-64">
                <div className="flex h-32 w-32 items-center justify-center rounded-full bg-emerald-500/10 md:h-44 md:w-44">
                  <BrainCircuit size={85} className="text-emerald-400" strokeWidth={1.2} />
                </div>
              </div>
            </div>

          </div>
        </section>

      </main>

      {/* FOOTER */}
      <footer className="border-t border-white/10 bg-[#060c16]">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-5 px-4 py-8 md:flex-row md:items-center md:px-8">

          <div>
            <h2 className="text-lg font-black">
              KRIKBUZZ<span className="text-emerald-400"> LIVE</span>
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Cricket. Connected. Always.
            </p>
          </div>

          <p className="text-xs text-slate-500">
            © 2026 Krikbuzz Live. Built for cricket fans.
          </p>

          <div className="flex flex-wrap gap-5 text-xs text-slate-400">
            <Link to="/live" className="hover:text-emerald-400">Matches</Link>
            <Link to="/predictions" className="hover:text-emerald-400">Predictions</Link>
            <Link to="/analytics" className="hover:text-blue-400">Match Analytics</Link>
            <Link to="/ask-ai" className="hover:text-emerald-400">Ask AI</Link>
            <Link to="/ai-prediction" className="hover:text-purple-400">AI Prediction</Link>
          </div>

        </div>
      </footer>

    </div>
  );
}

export default Home;
