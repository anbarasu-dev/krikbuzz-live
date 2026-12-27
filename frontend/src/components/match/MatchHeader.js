
import React from "react";
import { Radio, Zap, Trophy } from "lucide-react";

function MatchHeader() {
  return (
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl">

      {/* TOP MATCH INFO */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4 md:px-8">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-2 rounded-full bg-red-500/10 px-3 py-2 text-xs font-bold text-red-400">
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
            LIVE
          </span>
          <span className="text-xs text-slate-400">
            Demo T20 • India vs Australia
          </span>
        </div>

        <span className="rounded-full bg-white/10 px-3 py-2 text-xs text-slate-300">
          <Radio size={13} className="mr-2 inline" />
          MATCH CENTRE
        </span>
      </div>

      {/* SCOREBOARD */}
      <div className="grid grid-cols-3 items-center gap-2 px-4 py-10 md:px-10">

        <div className="flex flex-col items-center md:flex-row md:gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-blue-500/10 text-4xl md:h-20 md:w-20">
            🇮🇳
          </div>
          <div className="mt-3 text-center md:mt-0 md:text-left">
            <p className="text-sm font-bold text-slate-300">INDIA</p>
            <h2 className="mt-1 text-3xl font-black md:text-4xl">186/4</h2>
            <p className="text-xs text-slate-400">20.0 Overs</p>
          </div>
        </div>

        <div className="text-center">
          <Trophy className="mx-auto mb-3 text-yellow-400" size={25} />
          <p className="text-3xl font-black text-yellow-300 md:text-5xl">
            VS
          </p>
          <p className="mt-2 text-[10px] font-bold tracking-widest text-slate-500">
            T20 MATCH
          </p>
        </div>

        <div className="flex flex-col items-center md:flex-row-reverse md:gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-yellow-500/10 text-4xl md:h-20 md:w-20">
            🇦🇺
          </div>
          <div className="mt-3 text-center md:mt-0 md:text-right">
            <p className="text-sm font-bold text-slate-300">AUSTRALIA</p>
            <h2 className="mt-1 text-3xl font-black md:text-4xl">142/5</h2>
            <p className="text-xs text-slate-400">16.0 Overs</p>
          </div>
        </div>

      </div>

      {/* MATCH SITUATION */}
      <div className="border-t border-white/10 bg-[#101827] px-5 py-6 md:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">
              <Zap size={14} className="mr-2 inline" />
              Match Situation
            </p>
            <h3 className="mt-2 text-lg font-black md:text-2xl">
              Australia need 45 runs from 24 balls
            </h3>
          </div>

          <div>
            <p className="text-xs text-slate-400">Required Run Rate</p>
            <p className="mt-1 text-3xl font-black text-emerald-400">
              11.25
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-white/10 pt-5 md:grid-cols-4">
          {[
            ["Current Run Rate", "8.87"],
            ["Required Run Rate", "11.25"],
            ["Runs Needed", "45"],
            ["Balls Remaining", "24"]
          ].map(([label, value]) => (
            <div key={label}>
              <p className="text-xs text-slate-500">{label}</p>
              <p className="mt-2 text-xl font-bold">{value}</p>
            </div>
          ))}
        </div>
      </div>

    </section>
  );
}

export default MatchHeader;

