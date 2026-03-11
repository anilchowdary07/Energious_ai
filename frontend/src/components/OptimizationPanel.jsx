/* OptimizationPanel — Smart Allocation matching dashboard reference */

function AllocationBar({ label, pct, color }) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-sm">
        <span className="flex items-center gap-2 font-semibold text-slate-600">
          <div className="w-2 h-2 rounded-full" style={{ background: color }} />
          {label}
        </span>
        <span className="font-bold text-slate-900">{pct}%</span>
      </div>
      <div className="w-full h-2 bg-slate-200/50 rounded-full overflow-hidden">
        <div className="h-full rounded-full shadow-sm transition-all duration-700" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  )
}

export default function OptimizationPanel({ data }) {
  const alloc = data?.allocation ?? {}
  const perf  = data?.performance ?? {}

  const gridPct = alloc.grid_supply_pct    ?? 65
  const battPct = alloc.battery_pct        ?? 22
  const mktPct  = alloc.marketplace_pct   ?? 13
  const rec     = data?.ai_recommendation ?? 'Increase Battery discharge by 5% between 18:00 and 20:00 to offset peak market prices.'

  return (
    <div className="glass-card rounded-3xl p-6">
      <h3 className="text-lg font-bold text-slate-900 mb-6">Smart Allocation</h3>
      <div className="space-y-6">
        <AllocationBar label="Grid Direct"     pct={gridPct} color="#0ea5e9" />
        <AllocationBar label="Battery Storage" pct={battPct} color="#10b981" />
        <AllocationBar label="Open Market"     pct={mktPct}  color="#eab308" />
      </div>
      <div className="mt-8 p-4 bg-sky-500/5 rounded-xl border border-sky-500/10 text-xs leading-relaxed text-slate-600">
        <span className="text-sky-600 font-bold block mb-1">AI Recommendation:</span>
        {rec}
      </div>
    </div>
  )
}
