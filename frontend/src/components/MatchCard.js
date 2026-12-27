
import React from "react";
import { Radio, ArrowRight, Clock3 } from "lucide-react";

function MatchCard() {
  return (
    <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#111d30] shadow-2xl">

      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 animate-pulse rounded-full bg-red-500"></span>
          <span className="text-xs font-bold tracking-widest text-red-400">
            DEMO LIVE PREVIEW
          </span>
        </div>
        <span className="rounded-full bg-white/5 px-3 py-1 text-xs text-slate-400">
          T20 • Demo
        </span>
      </div>

      <div className="p-6 md:p-8">

        <div className="mb-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-[3px] text-slate-500">
            Demo Match Centre
          </p>
          <h2 className="mt-2 text-lg font-bold text-white">
            India vs Australia
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Illustrative scoreboard • Not actual match data
          </p>
        </div>

        <div className="grid grid-cols-3 items-center gap-3">

          <div className="text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-blue-400/20 bg-blue-500/10 text-3xl">
              🇮🇳
            </div>
            <h3 className="mt-3 font-bold text-white">IND</h3>
            <p className="mt-2 text-3xl font-black text-white">186<span className="text-slate-500">/</span>4</p>
            <p className="mt-1 text-xs text-slate-400">20.0 Overs</p>
          </div>

          <div className="text-center">
            <span className="text-xs font-bold text-slate-500">VS</span>
            <div className="my-3 text-2xl font-black text-emerald-400">•</div>
            <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-[10px] font-bold text-emerald-400">
              DEMO
            </span>
          </div>

          <div className="text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-yellow-400/20 bg-yellow-500/10 text-3xl">
              🇦🇺
            </div>
            <h3 className="mt-3 font-bold text-white">AUS</h3>
            <p className="mt-2 text-3xl font-black text-white">142<span className="text-slate-500">/</span>5</p>
            <p className="mt-1 text-xs text-slate-400">16.0 Overs</p>
          </div>
        </div>

        <div className="mt-8 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4">
          <p className="text-sm font-semibold text-emerald-400">
            Australia need 45 runs from 24 balls
          </p>
          <p className="mt-2 text-xs text-slate-400">
            Required Run Rate: 11.25
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-white/5 p-3">
            <p className="text-xs text-slate-500">Current Run Rate</p>
            <p className="mt-1 text-xl font-bold text-white">8.87</p>
          </div>
          <div className="rounded-xl bg-white/5 p-3">
            <p className="text-xs text-slate-500">Last 6 balls</p>
            <p className="mt-1 text-xl font-bold text-white">1 4 0 2 6 1</p>
          </div>
        </div>

        <button className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-4 font-bold text-slate-950 transition hover:bg-emerald-400">
          Open Match Centre <ArrowRight size={18} />
        </button>

      </div>
    </div>
  );
}

export default MatchCard;
