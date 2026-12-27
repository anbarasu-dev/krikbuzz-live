
import React from "react";

function StatCard({ icon: Icon, title, value, description }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#111d30] p-5 transition duration-300 hover:-translate-y-1 hover:border-emerald-500/30">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{title}</p>
        <div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-400">
          <Icon size={21} />
        </div>
      </div>

      <h3 className="mt-5 text-3xl font-black text-white">{value}</h3>
      <p className="mt-2 text-xs text-slate-500">{description}</p>
    </div>
  );
}

export default StatCard;
