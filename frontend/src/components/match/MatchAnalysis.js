
import React from "react";
import {
  TrendingUp,
  BrainCircuit,
  Target,
  Activity,
  Sparkles,
  Trophy
} from "lucide-react";

const overData = [
  { over: "10", runs: 7 },
  { over: "11", runs: 12 },
  { over: "12", runs: 5 },
  { over: "13", runs: 9 },
  { over: "14", runs: 14 },
  { over: "15", runs: 14 },
  { over: "16", runs: 1 }
];

function MatchAnalysis() {
  return (
    <section className="mt-8 grid gap-6 lg:grid-cols-3">

      {/* OVER BY OVER ANALYSIS */}
      <div className="rounded-2xl border border-white/10 bg-[#111d30] p-5 lg:col-span-2">

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="text-emerald-400" size={20} />
              <h2 className="font-bold">Over-by-Over Analysis</h2>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Runs scored in recent overs
            </p>
          </div>

          <span className="rounded-lg bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-400">
            AUSTRALIA
          </span>
        </div>

        {/* BAR CHART */}
        <div className="mt-8 flex h-48 items-end justify-around gap-3 border-b border-white/10 pb-2">

          {overData.map((item, index) => (
            <div
              key={item.over}
              className="flex h-full flex-1 flex-col items-center justify-end gap-2"
            >
              <span className="text-xs font-bold text-slate-300">
                {item.runs}
              </span>

              <div
                className={`w-full max-w-12 rounded-t-lg transition-all duration-500 ${
                  index === overData.length - 1
                    ? "bg-emerald-400"
                    : "bg-emerald-500/40 hover:bg-emerald-400"
                }`}
                style={{ height: `${(item.runs / 16) * 100}%` }}
              />

              <span className="text-[10px] text-slate-500">
                {item.over}
              </span>
            </div>
          ))}

        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Over number
          </p>

          <div className="flex items-center gap-2 text-xs text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Latest over
          </div>
        </div>
      </div>

      {/* WIN PROBABILITY */}
      <div className="rounded-2xl border border-white/10 bg-[#111d30] p-5">

        <div className="flex items-center gap-2">
          <Target className="text-emerald-400" size={20} />
          <h2 className="font-bold">Win Probability</h2>
        </div>

        <p className="mt-2 text-xs text-slate-500">
          Illustrative demo estimate
        </p>

        <div className="mt-8 text-center">
          <div className="relative mx-auto flex h-40 w-40 items-center justify-center rounded-full"
            style={{
              background: "conic-gradient(#10b981 0% 32%, #334155 32% 100%)"
            }}
          >
            <div className="flex h-32 w-32 flex-col items-center justify-center rounded-full bg-[#111d30]">
              <span className="text-3xl font-black text-emerald-400">
                32%
              </span>
              <span className="mt-1 text-[10px] text-slate-500">
                INDIA
              </span>
            </div>
          </div>
        </div>

        <div className="mt-8 space-y-4">

          <div>
            <div className="mb-2 flex justify-between text-sm">
              <span className="font-semibold">India</span>
              <span className="font-bold text-emerald-400">32%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-[32%] rounded-full bg-emerald-400" />
            </div>
          </div>

          <div>
            <div className="mb-2 flex justify-between text-sm">
              <span className="font-semibold">Australia</span>
              <span className="font-bold text-blue-400">68%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-[68%] rounded-full bg-blue-400" />
            </div>
          </div>

        </div>
      </div>

      {/* AI MATCH INSIGHT */}
      <div className="rounded-2xl border border-purple-500/20 bg-gradient-to-br from-[#21163b] to-[#111d30] p-6 lg:col-span-3">

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-500/20">
              <BrainCircuit className="text-purple-400" size={24} />
            </div>

            <div>
              <h2 className="font-bold">Krikbuzz AI Match Insights</h2>
              <p className="mt-1 text-xs text-purple-300">
                Intelligent match analysis
              </p>
            </div>
          </div>

          <span className="flex items-center gap-1 rounded-full border border-purple-400/20 bg-purple-500/10 px-3 py-2 text-xs font-bold text-purple-300">
            <Sparkles size={13} />
            AI PREVIEW
          </span>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">

          <div className="rounded-xl border border-white/5 bg-white/5 p-4">
            <Activity className="mb-3 text-purple-400" size={20} />
            <h3 className="text-sm font-bold">Match Pressure</h3>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Australia need 45 runs from 24 balls. The required run rate is higher than the current run rate.
            </p>
          </div>

          <div className="rounded-xl border border-white/5 bg-white/5 p-4">
            <Target className="mb-3 text-purple-400" size={20} />
            <h3 className="text-sm font-bold">Batting Strategy</h3>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Australia need to increase their scoring rate while preserving wickets.
            </p>
          </div>

          <div className="rounded-xl border border-white/5 bg-white/5 p-4">
            <Trophy className="mb-3 text-purple-400" size={20} />
            <h3 className="text-sm font-bold">Key Challenge</h3>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              The final four overs will be important in determining the result.
            </p>
          </div>

        </div>

        <p className="mt-5 border-t border-white/10 pt-4 text-xs text-slate-500">
          These are illustrative insights, not actual AI-generated predictions.
        </p>
      </div>

    </section>
  );
}

export default MatchAnalysis;
