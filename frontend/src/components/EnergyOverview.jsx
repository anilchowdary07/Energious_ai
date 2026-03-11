/* EnergyOverview — four metric cards matching dashboard reference design */

function TrendBadge({ value, label, positive }) {
  const isUp = positive !== false
  return (
    <div className={`flex items-center gap-1 text-xs font-medium ${isUp ? 'text-emerald-500' : 'text-rose-500'}`}>
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
        {isUp
          ? <polyline points="18 15 12 9 6 15" />
          : <polyline points="6 9 12 15 18 9" />}
      </svg>
      {value} {label}
    </div>
  )
}

function MetricIcon({ type }) {
  const configs = {
    generation: { stroke: '#0ea5e9', bg: 'rgba(14,165,233,0.1)', path: <path d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m12.728 0l-.707-.707M6.343 6.343l-.707-.707" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /> },
    demand:     { stroke: '#eab308', bg: 'rgba(234,179,8,0.1)',   path: <path d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /> },
    frequency:  { stroke: '#64748b', bg: 'rgba(100,116,139,0.1)', path: <path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /> },
    carbon:     { stroke: '#10b981', bg: 'rgba(16,185,129,0.1)',  path: <path d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /> },
  }
  const { stroke, bg, path } = configs[type] || configs.generation
  return (
    <span className="p-2 rounded-lg" style={{ background: bg }}>
      <svg className="w-5 h-5" fill="none" stroke={stroke} viewBox="0 0 24 24">{path}</svg>
    </span>
  )
}
export default function EnergyOverview({ data }) {
  const metrics = [
    {
      key: 'generation',
      label: 'TOTAL GENERATION',
      value: data?.total_generation_mw ?? 14.2,
      unit: 'MW',
      trend: '+8.4% vs last hour',
      positive: true,
    },
    {
      key: 'demand',
      label: 'CURRENT DEMAND',
      value: data?.current_demand_mw ?? 11.8,
      unit: 'MW',
      trend: '2.1% spike detected',
      positive: false,
      alertLabel: true,
    },
    {
      key: 'frequency',
      label: 'GRID FREQUENCY',
      value: data?.grid_frequency_hz ?? 50.01,
      unit: 'Hz',
      status: 'Stable',
      statusColor: 'text-emerald-500',
    },
    {
      key: 'carbon',
      label: 'CARBON INTENSITY',
      value: data?.carbon_intensity_gco2_kwh ?? 124,
      unit: 'gCO₂/kWh',
      status: '↓ Low Carbon Optimal',
      statusColor: 'text-emerald-500',
    },
  ]

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {metrics.map((m) => (
        <div key={m.key} className="glass-card p-6 rounded-2xl">
          <div className="flex justify-between items-start">
            <p className="text-slate-500 text-xs font-bold uppercase tracking-wider">{m.label}</p>
            <MetricIcon type={m.key} />
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <h3 className="text-3xl font-bold text-slate-900">{m.value}</h3>
            <span className="text-slate-500 font-medium">{m.unit}</span>
          </div>
          <div className="mt-2">
            {m.trend !== undefined ? (
              <TrendBadge value={m.trend} positive={m.positive} />
            ) : (
              <span className={`text-xs font-semibold flex items-center gap-1.5 ${m.statusColor}`}>
                {m.key === 'frequency' && (
                  <span className="flex h-2 w-2 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                )}
                {m.status}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
