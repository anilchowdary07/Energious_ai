/* EnergyOverview — four animated metric cards with live sparklines */
import { useState, useEffect } from 'react'

function useCountUp(target, delay = 0) {
  const [val, setVal] = useState(0)
  useEffect(() => {
    if (!target && target !== 0) return
    const t = parseFloat(target)
    const steps = 36
    const duration = 900
    let current = 0
    const inc = t / steps
    const timer = setTimeout(() => {
      const iv = setInterval(() => {
        current = Math.min(current + inc, t)
        setVal(current)
        if (current >= t) clearInterval(iv)
      }, duration / steps)
    }, delay)
    return () => clearTimeout(timer)
  }, [target, delay])
  return val
}

/* Mini sparkline bar chart (7 fake datapoints) */
function Sparkline({ color }) {
  const bars = [0.55, 0.7, 0.5, 0.8, 0.65, 0.9, 1.0]
  return (
    <div className="flex items-end gap-0.5 h-7 opacity-60">
      {bars.map((v, i) => (
        <div
          key={i}
          className="w-1.5 rounded-sm transition-all duration-700"
          style={{
            height: `${v * 100}%`,
            background: color,
            animationDelay: `${i * 60}ms`,
            animation: 'slideUpFade 0.4s ease both',
          }}
        />
      ))}
    </div>
  )
}

const METRIC_CONFIGS = {
  generation: {
    gradient: 'from-sky-500 to-cyan-400',
    glow: 'shadow-sky-500/25',
    bg: 'from-sky-50 to-cyan-50',
    path: (
      <>
        <circle cx="12" cy="12" r="5" strokeWidth="2" />
        <line x1="12" y1="1" x2="12" y2="3" strokeWidth="2" strokeLinecap="round" />
        <line x1="12" y1="21" x2="12" y2="23" strokeWidth="2" strokeLinecap="round" />
        <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" strokeWidth="2" strokeLinecap="round" />
        <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" strokeWidth="2" strokeLinecap="round" />
        <line x1="1" y1="12" x2="3" y2="12" strokeWidth="2" strokeLinecap="round" />
        <line x1="21" y1="12" x2="23" y2="12" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
    color: '#0ea5e9',
  },
  demand: {
    gradient: 'from-amber-500 to-orange-400',
    glow: 'shadow-amber-500/25',
    bg: 'from-amber-50 to-orange-50',
    path: <path d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />,
    color: '#eab308',
  },
  frequency: {
    gradient: 'from-violet-500 to-purple-400',
    glow: 'shadow-violet-500/25',
    bg: 'from-violet-50 to-purple-50',
    path: <path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />,
    color: '#8b5cf6',
  },
  carbon: {
    gradient: 'from-emerald-500 to-teal-400',
    glow: 'shadow-emerald-500/25',
    bg: 'from-emerald-50 to-teal-50',
    path: <path d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />,
    color: '#10b981',
  },
}

function MetricCard({ cfg, label, rawValue, unit, trend, positive, status, statusColor, alertLabel, delay = 0 }) {
  const animated = useCountUp(rawValue, delay)
  const { gradient, glow, bg, path, color } = cfg

  return (
    <div
      className="metric-card animate-slide-up relative overflow-hidden group cursor-default"
      style={{ animationDelay: `${delay}ms` }}
    >
      {/* Gradient top border strip */}
      <div className={`absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r ${gradient}`} />

      {/* Icon + label row */}
      <div className="flex justify-between items-start mb-4">
        <p className="text-slate-500 text-xs font-bold uppercase tracking-widest leading-tight">{label}</p>
        <div
          className={`p-2.5 rounded-xl bg-gradient-to-br ${gradient} shadow-lg ${glow} transition-transform duration-300 group-hover:scale-110`}
        >
          <svg className="w-4 h-4 text-white" fill="none" stroke="white" viewBox="0 0 24 24">{path}</svg>
        </div>
      </div>

      {/* Animated value */}
      <div className="flex items-baseline gap-1.5 mb-2">
        <span className="text-3xl font-extrabold text-slate-900 tabular-nums" style={{ letterSpacing: '-0.03em' }}>
          {animated.toFixed(rawValue % 1 === 0 ? 0 : 2)}
        </span>
        <span className="text-sm font-semibold text-slate-400">{unit}</span>
      </div>

      {/* Trend or status */}
      <div className="flex items-center justify-between">
        {trend !== undefined ? (
          <div className={`flex items-center gap-1 text-xs font-semibold ${positive ? 'text-emerald-500' : 'text-rose-500'}`}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              {positive ? <polyline points="18 15 12 9 6 15" /> : <polyline points="6 9 12 15 18 9" />}
            </svg>
            {trend}
          </div>
        ) : (
          <span className={`text-xs font-bold flex items-center gap-1.5 ${statusColor}`}>
            {cfg === METRIC_CONFIGS.frequency && <span className="live-dot" style={{ background: '#10b981' }} />}
            {status}
          </span>
        )}
        <Sparkline color={color} />
      </div>

      {/* Alert badge */}
      {alertLabel && (
        <div className="absolute top-3 right-3">
          <span className="text-[10px] bg-rose-100 text-rose-600 font-bold px-1.5 py-0.5 rounded-md">ALERT</span>
        </div>
      )}
    </div>
  )
}

export default function EnergyOverview({ data }) {
  const metrics = [
    {
      key: 'generation',
      label: 'Total Generation',
      rawValue: data?.total_generation_mw ?? 14.2,
      unit: 'MW',
      trend: '+8.4% vs last hour',
      positive: true,
      delay: 0,
    },
    {
      key: 'demand',
      label: 'Current Demand',
      rawValue: data?.current_demand_mw ?? 11.8,
      unit: 'MW',
      trend: '2.1% spike detected',
      positive: false,
      alertLabel: true,
      delay: 80,
    },
    {
      key: 'frequency',
      label: 'Grid Frequency',
      rawValue: data?.grid_frequency_hz ?? 50.01,
      unit: 'Hz',
      status: 'Stable',
      statusColor: 'text-emerald-500',
      delay: 160,
    },
    {
      key: 'carbon',
      label: 'Carbon Intensity',
      rawValue: data?.carbon_intensity_gco2_kwh ?? 124,
      unit: 'gCO₂/kWh',
      status: '↓ Low Carbon Optimal',
      statusColor: 'text-emerald-500',
      delay: 240,
    },
  ]

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
      {metrics.map((m) => (
        <MetricCard key={m.key} cfg={METRIC_CONFIGS[m.key]} {...m} />
      ))}
    </div>
  )
}

