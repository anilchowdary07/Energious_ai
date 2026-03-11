/* OptimizationPanel — Animated Smart Allocation with live bars */
import { useState, useEffect } from 'react'

function AnimatedBar({ label, pct, color, icon, kwh, delay = 0 }) {
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const t = setTimeout(() => setWidth(pct), delay + 200)
    return () => clearTimeout(t)
  }, [pct, delay])

  return (
    <div className="space-y-2 group">
      <div className="flex justify-between items-center">
        <span className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: color }} />
          {icon} {label}
        </span>
        <div className="text-right">
          <span className="text-base font-extrabold text-slate-900">{pct}%</span>
          {kwh && <span className="text-xs text-slate-400 ml-1">{kwh} kWh</span>}
        </div>
      </div>
      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full relative overflow-hidden"
          style={{
            width: `${width}%`,
            background: `linear-gradient(90deg, ${color}, ${color}cc)`,
            transition: 'width 1.2s cubic-bezier(0.4, 0, 0.2, 1)',
            boxShadow: `0 0 8px ${color}60`,
          }}
        >
          {/* Shimmer sweep */}
          <div
            className="absolute inset-0"
            style={{
              background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.4) 50%, transparent 100%)',
              animation: 'shimmer 2s infinite',
            }}
          />
        </div>
      </div>
    </div>
  )
}

export default function OptimizationPanel({ data }) {
  const alloc = data?.allocation ?? {}
  const perf  = data?.performance ?? {}
  const inputs = data?.inputs ?? {}

  const gridPct = alloc.grid_supply_pct    ?? 65
  const battPct = alloc.battery_pct        ?? 22
  const mktPct  = alloc.marketplace_pct   ?? 13
  const rec     = data?.ai_recommendation ?? 'Increase Battery discharge by 5% between 18:00 and 20:00 to offset peak market prices.'

  const utilization = perf.renewable_utilization_pct ?? 94.2
  const revenue     = perf.estimated_revenue_usd     ?? 12.75
  const co2         = perf.carbon_savings_kg         ?? 230.7

  return (
    <div className="glass-card rounded-3xl p-6">
      <div className="flex items-start justify-between mb-5">
        <h3 className="text-base font-bold text-slate-900">Smart Allocation</h3>
        <div className="flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-sky-50 text-sky-600 border border-sky-100">
          <span
            className="w-1.5 h-1.5 rounded-full bg-sky-500"
            style={{ animation: 'livePing 1.8s ease infinite' }}
          />
          {data?.solver ?? 'OR-Tools'}
        </div>
      </div>

      {/* Allocation bars */}
      <div className="space-y-5 mb-6">
        <AnimatedBar label="Grid Direct"     pct={gridPct} color="#0ea5e9" icon="⚡" kwh={alloc.grid_supply_kwh}    delay={0} />
        <AnimatedBar label="Battery Storage" pct={battPct} color="#10b981" icon="🔋" kwh={alloc.battery_storage_kwh} delay={100} />
        <AnimatedBar label="Open Market"     pct={mktPct}  color="#eab308" icon="💹" kwh={alloc.marketplace_kwh}    delay={200} />
      </div>

      {/* Performance mini-stats */}
      <div className="grid grid-cols-3 gap-2 mb-5">
        {[
          { l: 'Utilization', v: `${utilization}%`, c: '#10b981' },
          { l: 'Revenue',     v: `$${revenue}`,     c: '#eab308' },
          { l: 'CO₂ Saved',  v: `${co2} kg`,       c: '#06b6d4' },
        ].map(({ l, v, c }) => (
          <div key={l} className="text-center p-2.5 rounded-xl" style={{ background: `${c}0f` }}>
            <div className="text-sm font-extrabold" style={{ color: c }}>{v}</div>
            <div className="text-[10px] text-slate-400 mt-0.5 uppercase tracking-wider">{l}</div>
          </div>
        ))}
      </div>

      {/* AI Recommendation */}
      <div className="p-4 rounded-2xl border"
        style={{ background: 'linear-gradient(135deg, rgba(14,165,233,0.06), rgba(16,185,129,0.04))', borderColor: 'rgba(14,165,233,0.15)' }}>
        <div className="flex items-center gap-2 mb-2">
          <div className="w-5 h-5 rounded-full bg-sky-500 flex items-center justify-center flex-shrink-0">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3"><path d="M12 2a10 10 0 1 0 0 20a10 10 0 0 0 0-20zm0 5v6m0 4v.01"/></svg>
          </div>
          <span className="text-xs font-bold text-sky-700 uppercase tracking-wider">AI Recommendation</span>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">{rec}</p>
      </div>
    </div>
  )
}

