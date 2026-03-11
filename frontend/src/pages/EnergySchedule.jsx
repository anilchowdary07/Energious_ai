/**
 * EnergySchedule — 24-hour Battery Dispatch Schedule & Appliance Dispatcher
 *
 * Features:
 *  • Animated stacked area chart — solar / wind / battery / demand / Market
 *  • Battery SOC line chart with gradient fill
 *  • Smart appliance dispatcher timeline (hour-by-hour cards)
 *  • Power distribution summary with flowing donut
 *  • Flex-window insight cards (EV, AC, microwave, etc.)
 */
import { useState, useEffect, useCallback, useRef } from 'react'
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, Filler, Tooltip, Legend, ArcElement,
} from 'chart.js'
import { Line, Bar, Doughnut } from 'react-chartjs-2'
import AppNavbar from '../components/Navbar'
import { fetchSchedule } from '../services/api'

ChartJS.register(
  CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, Filler, Tooltip, Legend, ArcElement,
)

/* ── Appliance icon SVGs ───────────────────────────────────────────────── */
const ApplianceIcons = {
  car: ({ color = '#3b82f6' }) => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 17H3a2 2 0 0 1-2-2V9l3-6h14l3 6v6a2 2 0 0 1-2 2h-2" />
      <circle cx="7.5" cy="17.5" r="2.5" /><circle cx="16.5" cy="17.5" r="2.5" />
    </svg>
  ),
  wind: ({ color = '#06b6d4' }) => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2" />
      <path d="M9.6 4.6A2 2 0 1 1 11 8H2" />
      <path d="M12.6 19.4A2 2 0 1 0 14 16H2" />
    </svg>
  ),
  shirt: ({ color = '#8b5cf6' }) => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.38 3.46L16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.57a1 1 0 0 0 .99.86H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.86l.58-3.57a2 2 0 0 0-1.34-2.23z" />
    </svg>
  ),
  flame: ({ color = '#f97316' }) => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
    </svg>
  ),
  droplets: ({ color = '#10b981' }) => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z" />
      <path d="M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97" />
    </svg>
  ),
  zap: ({ color = '#eab308' }) => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  ),
  waves: ({ color = '#0ea5e9' }) => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1" />
      <path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1" />
      <path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1" />
    </svg>
  ),
}

function ApplianceIcon({ icon, color }) {
  const Comp = ApplianceIcons[icon] || ApplianceIcons.zap
  return <Comp color={color} />
}

/* ── Summary KPI card ─────────────────────────────────────────────────── */
function KpiCard({ label, value, unit, icon, color, delay = 0 }) {
  const [displayed, setDisplayed] = useState(0)

  useEffect(() => {
    if (!value) return
    const target = parseFloat(value)
    const duration = 1200
    const steps = 40
    const inc = target / steps
    let current = 0
    const t = setTimeout(() => {
      const interval = setInterval(() => {
        current = Math.min(current + inc, target)
        setDisplayed(current)
        if (current >= target) clearInterval(interval)
      }, duration / steps)
    }, delay)
    return () => clearTimeout(t)
  }, [value, delay])

  return (
    <div className="schedule-card animate-slide-up flex flex-col gap-3" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-widest text-slate-400">{label}</span>
        <span className="p-2 rounded-xl" style={{ background: `${color}18` }}>
          {icon}
        </span>
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className="text-3xl font-extrabold text-slate-900 stat-number" style={{ color }}>
          {displayed.toFixed(typeof value === 'number' && value % 1 !== 0 ? 1 : 0)}
        </span>
        <span className="text-sm font-medium text-slate-400">{unit}</span>
      </div>
    </div>
  )
}

/* ── Power Flow stacked bar chart ─────────────────────────────────────── */
function PowerFlowChart({ schedule }) {
  const labels = schedule.map((s) => s.label)

  const chartData = {
    labels,
    datasets: [
      {
        label: 'Solar (kWh)',
        data: schedule.map((s) => s.solar_kwh),
        backgroundColor: 'rgba(251,191,36,0.75)',
        borderColor: '#f59e0b',
        borderWidth: 1,
        borderRadius: 3,
        stack: 'gen',
      },
      {
        label: 'Wind (kWh)',
        data: schedule.map((s) => s.wind_kwh),
        backgroundColor: 'rgba(6,182,212,0.7)',
        borderColor: '#06b6d4',
        borderWidth: 1,
        borderRadius: 3,
        stack: 'gen',
      },
      {
        label: 'Grid Demand (kWh)',
        data: schedule.map((s) => -s.demand_kwh),
        backgroundColor: 'rgba(239,68,68,0.5)',
        borderColor: '#ef4444',
        borderWidth: 1,
        borderRadius: 3,
        stack: 'dem',
      },
      {
        label: 'Battery Charge (kWh)',
        data: schedule.map((s) => s.battery_action === 'charging' ? -s.battery_kw : 0),
        backgroundColor: 'rgba(16,185,129,0.65)',
        borderColor: '#10b981',
        borderWidth: 1,
        borderRadius: 3,
        stack: 'dem',
      },
      {
        label: 'Market Sales (kWh)',
        data: schedule.map((s) => -s.market_kwh),
        backgroundColor: 'rgba(234,179,8,0.55)',
        borderColor: '#eab308',
        borderWidth: 1,
        borderRadius: 3,
        stack: 'dem',
      },
    ],
  }

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    animation: { duration: 900, easing: 'easeOutQuart' },
    plugins: {
      legend: {
        position: 'top',
        align: 'end',
        labels: {
          boxWidth: 10, boxHeight: 10, borderRadius: 3,
          usePointStyle: true, pointStyle: 'rectRounded',
          color: '#64748b', font: { size: 11 }, padding: 14,
        },
      },
      tooltip: {
        backgroundColor: 'rgba(15,23,42,0.95)',
        titleColor: '#94a3b8', bodyColor: '#f1f5f9',
        borderColor: 'rgba(56,189,248,0.3)', borderWidth: 1,
        padding: 12, cornerRadius: 10,
        callbacks: {
          label: (ctx) => {
            const v = Math.abs(ctx.parsed.y).toFixed(2)
            return ` ${ctx.dataset.label}: ${v} kWh`
          },
        },
      },
    },
    scales: {
      x: {
        stacked: true,
        grid: { display: false },
        ticks: { color: '#94a3b8', font: { size: 10 }, maxTicksLimit: 8, maxRotation: 0 },
      },
      y: {
        stacked: true,
        grid: { color: 'rgba(148,163,184,0.1)' },
        ticks: {
          color: '#94a3b8', font: { size: 10 },
          callback: (v) => `${Math.abs(v)} kWh`,
        },
      },
    },
  }

  return (
    <div className="dashboard-card animate-slide-up-2">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="font-bold text-slate-800 text-base">24-Hour Power Flow</h3>
          <p className="text-xs text-slate-400 mt-0.5">Generation vs demand vs battery dispatch vs market</p>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-600 text-xs font-semibold">
          <span className="live-dot" /> Live Dispatch
        </div>
      </div>
      <div className="h-64">
        <Bar data={chartData} options={options} />
      </div>
      <p className="text-xs text-slate-400 mt-3 text-center">
        ↑ generation · ↓ demand / battery charge / market — bars below zero = consumption of surplus
      </p>
    </div>
  )
}

/* ── Battery SOC Line Chart ───────────────────────────────────────────── */
function BatterySocChart({ schedule }) {
  const labels = schedule.map((s) => s.label)
  const socData = schedule.map((s) => s.soc_pct)

  // color per point by SOC
  const pointColors = socData.map((v) =>
    v < 30 ? '#ef4444' : v < 60 ? '#eab308' : '#10b981'
  )

  const data = {
    labels,
    datasets: [
      {
        label: 'Battery SOC (%)',
        data: socData,
        borderColor: '#10b981',
        backgroundColor: (ctx) => {
          const gradient = ctx.chart.ctx.createLinearGradient(0, 0, 0, 200)
          gradient.addColorStop(0, 'rgba(16,185,129,0.4)')
          gradient.addColorStop(1, 'rgba(16,185,129,0.01)')
          return gradient
        },
        fill: true,
        tension: 0.45,
        borderWidth: 2.5,
        pointRadius: 4,
        pointBackgroundColor: pointColors,
        pointBorderColor: '#fff',
        pointBorderWidth: 2,
        pointHoverRadius: 7,
      },
    ],
  }

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 1000, easing: 'easeInOutQuart' },
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: 'rgba(15,23,42,0.95)',
        titleColor: '#94a3b8', bodyColor: '#f1f5f9',
        borderColor: 'rgba(16,185,129,0.3)', borderWidth: 1,
        padding: 12, cornerRadius: 10,
        callbacks: {
          label: (ctx) => {
            const v = ctx.parsed.y.toFixed(1)
            const entry = schedule[ctx.dataIndex]
            const action = entry.battery_action
            const badge = action === 'charging' ? '⚡ Charging' : action === 'discharging' ? '🔋 Discharging' : '— Idle'
            return [` SOC: ${v}%  ${badge}`]
          },
        },
      },
      annotation: {},
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: '#94a3b8', font: { size: 10 }, maxTicksLimit: 8, maxRotation: 0 },
      },
      y: {
        min: 0, max: 100,
        grid: { color: 'rgba(148,163,184,0.1)' },
        ticks: {
          color: '#94a3b8', font: { size: 10 },
          callback: (v) => `${v}%`,
        },
      },
    },
  }

  const finalSoc = socData[socData.length - 1] ?? 50
  const socColor = finalSoc < 30 ? '#ef4444' : finalSoc < 60 ? '#eab308' : '#10b981'

  return (
    <div className="dashboard-card animate-slide-up-3">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="font-bold text-slate-800 text-base">Battery State-of-Charge</h3>
          <p className="text-xs text-slate-400 mt-0.5">SOC tracked across 24h dispatch cycle (50 kWh pack)</p>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-400">Final SOC</div>
          <div className="text-xl font-extrabold" style={{ color: socColor }}>{finalSoc.toFixed(1)}%</div>
        </div>
      </div>
      <div className="h-52">
        <Line data={data} options={options} />
      </div>
      {/* SOC legend */}
      <div className="flex gap-4 mt-3 justify-center text-xs text-slate-500">
        {[['#ef4444','< 30% critical'],['#eab308','30–60% moderate'],['#10b981','> 60% healthy']].map(([c,l])=>(
          <div key={l} className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full inline-block" style={{background:c}} />
            {l}
          </div>
        ))}
      </div>
    </div>
  )
}

/* ── Appliance Dispatch Timeline ──────────────────────────────────────── */
function ApplianceTimeline({ schedule }) {
  const [selectedHour, setSelectedHour] = useState(null)

  const flexHours = schedule.filter((s) => s.is_flex_window)
  const selected = selectedHour !== null ? schedule[selectedHour] : null

  return (
    <div className="dashboard-card animate-slide-up-4">
      <div className="flex items-start justify-between mb-5">
        <div>
          <h3 className="font-bold text-slate-800 text-base">Smart Appliance Dispatcher</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Click any green hour to see which appliances can run on solar surplus
          </p>
        </div>
        <div className="text-xs px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-100">
          {flexHours.length} flex windows
        </div>
      </div>

      {/* Hour grid — 24 columns */}
      <div className="grid grid-cols-12 gap-1.5 mb-5">
        {schedule.map((s, i) => {
          const isSelected = selectedHour === i
          const action = s.battery_action
          const bg = s.is_flex_window
            ? isSelected ? '#10b981' : 'rgba(16,185,129,0.15)'
            : action === 'discharging'
              ? 'rgba(239,68,68,0.1)'
              : 'rgba(148,163,184,0.08)'
          const textColor = s.is_flex_window
            ? isSelected ? '#fff' : '#059669'
            : action === 'discharging' ? '#ef4444' : '#94a3b8'

          return (
            <button
              key={i}
              onClick={() => setSelectedHour(isSelected ? null : i)}
              className="flex flex-col items-center py-2 rounded-lg text-center transition-all duration-200 hover:scale-105 focus:outline-none"
              style={{ background: bg, border: isSelected ? '2px solid #10b981' : '2px solid transparent' }}
            >
              <span className="text-[10px] font-bold" style={{ color: textColor }}>
                {s.label}
              </span>
              <span className="text-[9px] mt-0.5" style={{ color: textColor }}>
                {s.is_flex_window ? `+${s.flex_surplus_kw.toFixed(1)}` : action === 'discharging' ? '↓bat' : '—'}
              </span>
            </button>
          )
        })}
      </div>

      {/* Legend */}
      <div className="flex gap-4 text-xs text-slate-400 mb-5">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded" style={{ background: 'rgba(16,185,129,0.3)' }} /> Flex window (surplus)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded" style={{ background: 'rgba(239,68,68,0.2)' }} /> Battery discharging
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded" style={{ background: 'rgba(148,163,184,0.15)' }} /> Idle / charging
        </span>
      </div>

      {/* Selected hour detail */}
      {selected ? (
        <div className="animate-slide-up rounded-2xl p-5 border"
          style={{ background: selected.is_flex_window ? 'rgba(16,185,129,0.06)' : 'rgba(239,68,68,0.04)', borderColor: selected.is_flex_window ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.15)' }}>
          <div className="flex items-center justify-between mb-4">
            <h4 className="font-bold text-slate-800">{selected.label} — Dispatch Plan</h4>
            <div className="flex gap-2">
              <span className="text-xs px-2.5 py-1 rounded-full font-bold"
                style={{ background: selected.is_flex_window ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.1)', color: selected.is_flex_window ? '#059669' : '#ef4444' }}>
                {selected.is_flex_window ? `+${selected.flex_surplus_kw.toFixed(1)} kW surplus` : `${Math.abs(selected.surplus_kwh).toFixed(1)} kW deficit`}
              </span>
              <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 font-bold capitalize">
                Battery: {selected.battery_action}
              </span>
            </div>
          </div>

          {/* Power breakdown row */}
          <div className="grid grid-cols-4 gap-3 mb-5">
            {[
              { l: 'Solar', v: selected.solar_kwh.toFixed(2), u: 'kWh', c: '#f59e0b' },
              { l: 'Wind', v: selected.wind_kwh.toFixed(2), u: 'kWh', c: '#06b6d4' },
              { l: 'Demand', v: selected.demand_kwh.toFixed(2), u: 'kWh', c: '#ef4444' },
              { l: selected.battery_action === 'charging' ? 'Charging' : selected.battery_action === 'discharging' ? 'Discharging' : 'Battery',
                v: selected.battery_kw.toFixed(2), u: 'kW', c: '#10b981' },
            ].map(({ l, v, u, c }) => (
              <div key={l} className="text-center p-3 rounded-xl" style={{ background: `${c}12` }}>
                <div className="text-lg font-extrabold" style={{ color: c }}>{v}</div>
                <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{u}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">{l}</div>
              </div>
            ))}
          </div>

          {/* SOC bar */}
          <div className="mb-5">
            <div className="flex justify-between text-xs text-slate-500 mb-1.5">
              <span>Battery SOC</span>
              <span className="font-bold">{selected.soc_pct.toFixed(1)}%  ({selected.soc_kwh.toFixed(1)} / 50 kWh)</span>
            </div>
            <div className="w-full h-3 bg-slate-200/50 rounded-full overflow-hidden">
              <div className="soc-bar" style={{ width: `${selected.soc_pct}%` }} />
            </div>
          </div>

          {/* Appliance recommendations */}
          {selected.is_flex_window && selected.recommended_appliances.length > 0 ? (
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">
                Recommended appliances for this hour
              </p>
              <div className="flex flex-wrap gap-2">
                {selected.recommended_appliances.map((app, i) => (
                  <div
                    key={i}
                    className="appliance-badge"
                    style={{
                      background: `${app.color}18`,
                      border: `1px solid ${app.color}35`,
                      color: app.color,
                      animationDelay: `${i * 60}ms`,
                    }}
                  >
                    <ApplianceIcon icon={app.icon} color={app.color} />
                    <span>{app.name}</span>
                    <span className="text-[10px] opacity-70">{app.power_kw} kW</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-400 mt-3">
                Total appliance draw: <strong>{selected.recommended_appliances.reduce((a,b)=>a+b.power_kw,0).toFixed(1)} kW</strong> out of{' '}
                <strong>{selected.flex_surplus_kw.toFixed(1)} kW</strong> available surplus
              </p>
            </div>
          ) : !selected.is_flex_window ? (
            <div className="rounded-xl p-4 bg-rose-50 border border-rose-100 text-sm text-rose-600">
              ⚠️ This hour has a demand deficit. Battery is{' '}
              {selected.battery_action === 'discharging' ? 'discharging to cover it' : 'insufficient — grid import required'}.
              Avoid running high-power appliances.
            </div>
          ) : (
            <div className="rounded-xl p-4 bg-slate-50 text-sm text-slate-500">
              Surplus too small for major appliances. Trickle-charge mobile devices or small loads only.
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl p-5 bg-slate-50/60 border border-dashed border-slate-200 text-center text-slate-400 text-sm">
          Select an hour above to see its appliance dispatch plan
        </div>
      )}
    </div>
  )
}

/* ── Best Flex Windows Carousel ───────────────────────────────────────── */
function FlexWindowCards({ schedule }) {
  const bestWindows = schedule
    .filter((s) => s.is_flex_window)
    .sort((a, b) => b.flex_surplus_kw - a.flex_surplus_kw)
    .slice(0, 6)

  const applianceGradients = {
    car:      'from-blue-500/10 to-blue-600/5',
    wind:     'from-cyan-500/10 to-cyan-600/5',
    shirt:    'from-violet-500/10 to-violet-600/5',
    flame:    'from-orange-500/10 to-orange-600/5',
    droplets: 'from-emerald-500/10 to-emerald-600/5',
    zap:      'from-amber-500/10 to-amber-600/5',
    waves:    'from-sky-500/10 to-sky-600/5',
  }

  return (
    <div className="animate-slide-up-4">
      <h3 className="font-bold text-slate-800 text-base mb-4">Top Flex Windows — Best Appliance Opportunities</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {bestWindows.map((w, i) => (
          <div
            key={i}
            className="schedule-card"
            style={{ animationDelay: `${i * 80}ms`, animation: 'slideUpFade 0.5s ease both' }}
          >
            {/* Time + surplus badge */}
            <div className="flex items-center justify-between mb-3">
              <span className="text-lg font-extrabold text-slate-800">{w.label}</span>
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
                +{w.flex_surplus_kw.toFixed(1)} kW free
              </span>
            </div>

            {/* Generation bars */}
            <div className="space-y-1.5 mb-3">
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-slate-400 w-10">Solar</span>
                <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-amber-400 rounded-full transition-all" style={{ width: `${Math.min(100, w.solar_kwh * 11)}%` }} />
                </div>
                <span className="text-[10px] font-bold text-amber-600">{w.solar_kwh.toFixed(1)}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-slate-400 w-10">Wind</span>
                <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-cyan-400 rounded-full transition-all" style={{ width: `${Math.min(100, w.wind_kwh * 11)}%` }} />
                </div>
                <span className="text-[10px] font-bold text-cyan-600">{w.wind_kwh.toFixed(1)}</span>
              </div>
            </div>

            {/* Appliance badges */}
            {w.recommended_appliances.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {w.recommended_appliances.slice(0, 3).map((app, j) => (
                  <div
                    key={j}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold"
                    style={{ background: `${app.color}14`, color: app.color }}
                  >
                    <ApplianceIcon icon={app.icon} color={app.color} />
                    {app.name}
                  </div>
                ))}
                {w.recommended_appliances.length > 3 && (
                  <span className="text-[11px] text-slate-400 self-center">+{w.recommended_appliances.length - 3} more</span>
                )}
              </div>
            ) : (
              <span className="text-xs text-slate-400">Small loads only</span>
            )}

            {/* Market kWh */}
            {w.market_kwh > 0 && (
              <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-amber-600 font-medium">
                💰 {w.market_kwh.toFixed(2)} kWh available for marketplace
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

/* ── Power Distribution Donut ─────────────────────────────────────────── */
function PowerDistributionDonut({ summary }) {
  const grid  = summary?.total_demand_kwh    ?? 0
  const batt  = summary?.total_charged_kwh   ?? 0
  const mkt   = summary?.total_marketplace_kwh ?? 0
  const total = grid + batt + mkt || 1

  const donutData = {
    labels: ['Grid Supply', 'Battery Charging', 'Marketplace'],
    datasets: [{
      data: [grid, batt, mkt],
      backgroundColor: ['rgba(59,130,246,0.8)', 'rgba(16,185,129,0.8)', 'rgba(234,179,8,0.8)'],
      borderColor: ['#3b82f6', '#10b981', '#eab308'],
      borderWidth: 2,
      hoverOffset: 8,
    }],
  }

  const donutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '72%',
    animation: { duration: 1200, easing: 'easeOutQuart' },
    plugins: {
      legend: {
        position: 'right',
        labels: {
          boxWidth: 10, boxHeight: 10, borderRadius: 3,
          usePointStyle: true, pointStyle: 'circle',
          color: '#64748b', font: { size: 12 }, padding: 14,
        },
      },
      tooltip: {
        backgroundColor: 'rgba(15,23,42,0.95)',
        titleColor: '#94a3b8', bodyColor: '#f1f5f9',
        borderColor: 'rgba(56,189,248,0.3)', borderWidth: 1,
        padding: 12, cornerRadius: 10,
        callbacks: {
          label: (ctx) => {
            const pct = ((ctx.parsed / total) * 100).toFixed(1)
            return ` ${ctx.label}: ${ctx.parsed.toFixed(1)} kWh  (${pct}%)`
          },
        },
      },
    },
  }

  return (
    <div className="schedule-card animate-slide-up-3">
      <h3 className="font-bold text-slate-800 text-sm mb-4">24h Power Distribution</h3>
      <div className="relative h-48">
        <Doughnut data={donutData} options={donutOptions} />
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <div className="text-2xl font-extrabold text-slate-800">{(summary?.total_generation_kwh ?? 0).toFixed(0)}</div>
          <div className="text-xs text-slate-400 mt-0.5">kWh total</div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 mt-4">
        {[
          { l: 'Grid', v: grid.toFixed(0), c: '#3b82f6' },
          { l: 'Battery', v: batt.toFixed(0), c: '#10b981' },
          { l: 'Market', v: mkt.toFixed(0), c: '#eab308' },
        ].map(({ l, v, c }) => (
          <div key={l} className="text-center">
            <div className="text-lg font-extrabold" style={{ color: c }}>{v}</div>
            <div className="text-[10px] text-slate-400 uppercase tracking-wider">{l} kWh</div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ── Self-Sufficiency Ring ────────────────────────────────────────────── */
function SelfSufficiencyRing({ pct = 0 }) {
  const color = pct >= 80 ? '#10b981' : pct >= 50 ? '#eab308' : '#ef4444'
  return (
    <div className="schedule-card animate-slide-up-4 flex flex-col items-center justify-center gap-3">
      <h3 className="font-bold text-slate-800 text-sm self-start">Self-Sufficiency</h3>
      <div className="relative w-32 h-32">
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
          <circle cx="50" cy="50" r="38" fill="none" stroke="#e2e8f0" strokeWidth="10" />
          <circle
            cx="50" cy="50" r="38" fill="none"
            stroke={color} strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${pct * 2.388}  ${2.388 * 100}`}
            style={{ transition: 'stroke-dasharray 1.4s cubic-bezier(0.4,0,0.2,1) 0.3s' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="text-2xl font-extrabold" style={{ color }}>{pct.toFixed(1)}%</div>
        </div>
      </div>
      <p className="text-xs text-slate-400 text-center">
        % of demand covered by own renewable generation
      </p>
    </div>
  )
}

/* ── Loading skeleton ────────────────────────────────────────────────── */
function ScheduleSkeleton() {
  return (
    <div className="space-y-8 animate-fade-in">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="schedule-card h-28">
            <div className="shimmer rounded h-3 w-24 mb-3" />
            <div className="shimmer rounded h-8 w-16 mb-2" />
            <div className="shimmer rounded h-2 w-28" />
          </div>
        ))}
      </div>
      <div className="shimmer rounded-2xl h-72" />
      <div className="shimmer rounded-2xl h-64" />
    </div>
  )
}

/* ══════════════════════════════════════════════════════════
   Main EnergySchedule page
══════════════════════════════════════════════════════════ */
export default function EnergySchedule() {
  const [scheduleData, setScheduleData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [lastUpdated, setLastUpdated] = useState(null)
  const [activeTab, setActiveTab] = useState('flow')

  const load = useCallback(async () => {
    try {
      const data = await fetchSchedule()
      setScheduleData(data)
      setLastUpdated(new Date().toLocaleTimeString())
    } catch (err) {
      console.warn('Schedule load error:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    const iv = setInterval(load, 60000)
    return () => clearInterval(iv)
  }, [load])

  const schedule = scheduleData?.schedule ?? []
  const summary  = scheduleData?.summary  ?? {}

  return (
    <div className="bg-dashboard text-slate-800">
      {/* Colour shards */}
      <div style={{ position: 'fixed', inset: 0, zIndex: 0, overflow: 'hidden', pointerEvents: 'none' }}>
        <div className="shard shard-float"  style={{ top: '-8%', left: '-8%',  width: '45%', height: '45%', background: '#38bdf8' }} />
        <div className="shard shard-float-slow" style={{ bottom: '-10%', right: '-8%', width: '42%', height: '42%', background: '#10b981' }} />
        <div className="shard shard-float"  style={{ top: '35%', right: '5%',  width: '28%', height: '28%', background: '#eab308' }} />
      </div>

      <div style={{ position: 'relative', zIndex: 1 }}>
        <AppNavbar />

        <main className="p-6 lg:p-8 max-w-[1600px] mx-auto space-y-8">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-slide-up">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-sky-500 flex items-center justify-center shadow-lg shadow-emerald-500/25">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="1" y="6" width="15" height="14" rx="2" />
                    <path d="m16 6 4-4 2 2-3.5 3.5" />
                    <path d="m8 10.86.93 2.33" />
                    <path d="m4 15.4 1.6-1.6 1.6 1.6" />
                    <path d="m10 17-1.6-1.6" />
                  </svg>
                </div>
                <h1 className="text-2xl font-extrabold text-slate-800">Energy Dispatch Schedule</h1>
              </div>
              <p className="text-sm text-slate-400 ml-13">
                24-hour multi-period battery dispatch · appliance optimizer · power flow analysis
              </p>
            </div>

            <div className="flex items-center gap-3">
              {lastUpdated && <span className="text-xs text-slate-400">Updated: {lastUpdated}</span>}
              <button
                onClick={load}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/70 border border-white/80 text-slate-600 text-sm font-semibold hover:bg-white hover:text-slate-800 transition-all shadow-sm"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
                </svg>
                Refresh
              </button>
            </div>
          </div>

          {loading ? <ScheduleSkeleton /> : (
            <>
              {/* KPI row */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiCard
                  label="Total Generation" value={summary.total_generation_kwh ?? 0}
                  unit="kWh" delay={0} color="#f59e0b"
                  icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/></svg>}
                />
                <KpiCard
                  label="Flex Windows" value={summary.flex_windows_count ?? 0}
                  unit="hours" delay={80} color="#10b981"
                  icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>}
                />
                <KpiCard
                  label="Market Revenue" value={summary.revenue_usd ?? 0}
                  unit="USD" delay={160} color="#8b5cf6"
                  icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>}
                />
                <KpiCard
                  label="CO₂ Avoided" value={summary.carbon_avoided_kg ?? 0}
                  unit="kg" delay={240} color="#06b6d4"
                  icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#06b6d4" strokeWidth="2"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>}
                />
              </div>

              {/* Tab nav */}
              <div className="flex gap-2 animate-slide-up-2">
                {[
                  { id: 'flow',      label: 'Power Flow',      icon: '📊' },
                  { id: 'soc',       label: 'Battery SOC',     icon: '🔋' },
                  { id: 'dispatch',  label: 'Appliance Dispatch', icon: '⚡' },
                  { id: 'insights',  label: 'Flex Windows',    icon: '🌱' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200 ${
                      activeTab === tab.id
                        ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30'
                        : 'bg-white/60 text-slate-500 hover:bg-white hover:text-slate-700 border border-white/70'
                    }`}
                  >
                    <span>{tab.icon}</span> {tab.label}
                  </button>
                ))}
              </div>

              {/* Tab content */}
              {activeTab === 'flow' && schedule.length > 0 && (
                <div className="space-y-6">
                  <PowerFlowChart schedule={schedule} />
                  <div className="grid lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2">
                      <BatterySocChart schedule={schedule} />
                    </div>
                    <div className="flex flex-col gap-4">
                      <PowerDistributionDonut summary={summary} />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'soc' && schedule.length > 0 && (
                <div className="space-y-6">
                  <BatterySocChart schedule={schedule} />
                  <div className="grid lg:grid-cols-4 gap-4">
                    <SelfSufficiencyRing pct={summary.self_sufficiency_pct ?? 0} />
                    <div className="lg:col-span-3">
                      <PowerDistributionDonut summary={summary} />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'dispatch' && schedule.length > 0 && (
                <ApplianceTimeline schedule={schedule} />
              )}

              {activeTab === 'insights' && schedule.length > 0 && (
                <div className="space-y-6">
                  <FlexWindowCards schedule={schedule} />
                  <div className="dashboard-card">
                    <h3 className="font-bold text-slate-800 mb-4">Dispatch Efficiency Summary</h3>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {[
                        { l: 'Self-sufficiency', v: `${(summary.self_sufficiency_pct ?? 0).toFixed(1)}%`, c: '#10b981', desc: 'Own renewables covering local demand' },
                        { l: 'Peak Gen Hour', v: `${String(summary.peak_generation_hour ?? 0).padStart(2,'0')}:00`, c: '#f59e0b', desc: 'Hour of maximum combined generation' },
                        { l: 'Peak Demand Hour', v: `${String(summary.peak_demand_hour ?? 0).padStart(2,'0')}:00`, c: '#ef4444', desc: 'Critical hour for grid support' },
                        { l: 'Battery Cycled', v: `${((summary.total_charged_kwh ?? 0) + (summary.total_discharged_kwh ?? 0)).toFixed(1)} kWh`, c: '#8b5cf6', desc: 'Total energy moved through battery' },
                      ].map(({ l, v, c, desc }) => (
                        <div key={l} className="p-4 rounded-xl" style={{ background: `${c}0c`, border: `1px solid ${c}25` }}>
                          <div className="text-xs text-slate-400 mb-1">{l}</div>
                          <div className="text-2xl font-extrabold mb-1" style={{ color: c }}>{v}</div>
                          <div className="text-xs text-slate-400 leading-relaxed">{desc}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {schedule.length === 0 && (
                <div className="text-center py-20 text-slate-400">
                  <div className="text-4xl mb-4">⚡</div>
                  <p className="font-semibold text-lg">No schedule data available</p>
                  <p className="text-sm mt-2">The backend may still be training models. Click Refresh in a moment.</p>
                </div>
              )}
            </>
          )}
        </main>

        <footer className="text-center py-5 text-xs text-slate-400 border-t border-slate-200/50 mt-8">
          © 2026 Energenious AI — Battery Dispatch & Appliance Optimization Engine
        </footer>
      </div>
    </div>
  )
}
