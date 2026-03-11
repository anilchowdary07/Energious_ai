/**
 * Dashboard — Main application screen.
 * Enhanced with animations, Schedule CTA, and improved visual hierarchy.
 */
import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, PointElement, LineElement,
  Filler, Tooltip, Legend, ArcElement,
} from 'chart.js'
import { Line, Doughnut } from 'react-chartjs-2'
import AppNavbar from '../components/Navbar'
import EnergyOverview from '../components/EnergyOverview'
import OptimizationPanel from '../components/OptimizationPanel'
import RenewableForecastChart from '../components/RenewableForecastChart'
import DemandForecastChart from '../components/DemandForecastChart'
import {
  fetchRealtimeData,
  fetchOptimization,
  fetchRenewableForecast,
  fetchDemandForecast,
} from '../services/api'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend, ArcElement)

/* ── Grid Optimization Chart (main panel) ─────────────────────────────── */
function GridOptimizationChart({ realtimeData, renewableData, demandData }) {
  const labels = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`)

  // Real LSTM forecast: total generation (solar + wind) per hour
  const predicted = renewableData?.hourly_forecast?.length
    ? renewableData.hourly_forecast.map((h) => +(h.solar_kwh + h.wind_kwh).toFixed(2))
    : labels.map((_, h) => {
        const solar = Math.max(0, Math.sin(Math.PI * (h - 6) / 14)) * 8.5
        return +(solar + 4.2).toFixed(2)
      })

  // Real Prophet/MLP demand forecast per hour
  const rawDemand = demandData?.hourly_forecast ?? []
  const actual = rawDemand.length
    ? rawDemand.map((h) => +(h.demand_kwh ?? h.grid_load_kwh ?? 0).toFixed(2))
    : labels.map((_, h) => {
        const morning = Math.exp(-((h - 9) ** 2) / 8) * 4
        const evening = Math.exp(-((h - 19) ** 2) / 6) * 5
        return +(8 + morning + evening).toFixed(2)
      })

  const data = {
    labels,
    datasets: [
      {
        label: 'Predicted Generation',
        data: predicted,
        borderColor: '#3b82f6',
        backgroundColor: 'rgba(59,130,246,0.08)',
        fill: true,
        tension: 0.4,
        borderWidth: 2.5,
        pointRadius: 0,
        pointHoverRadius: 5,
        pointHoverBackgroundColor: '#3b82f6',
      },
      {
        label: 'Actual Demand',
        data: actual,
        borderColor: '#94a3b8',
        borderDash: [8, 4],
        backgroundColor: 'transparent',
        tension: 0.4,
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 5,
        pointHoverBackgroundColor: '#94a3b8',
      },
    ],
  }

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#1e293b',
        titleColor: '#94a3b8',
        bodyColor: '#f1f5f9',
        borderColor: '#334155',
        borderWidth: 1,
        padding: 10,
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: {
          color: '#94a3b8',
          font: { size: 11, family: 'Inter' },
          maxTicksLimit: 7,
          maxRotation: 0,
        },
      },
      y: {
        grid: { color: 'rgba(148,163,184,0.1)', drawBorder: false },
        ticks: { color: '#94a3b8', font: { size: 11, family: 'Inter' } },
        beginAtZero: true,
      },
    },
  }

  const peakEff = realtimeData?.peak_efficiency_percent ?? 98.2
  const storage = realtimeData?.battery_storage_percent ?? 84
  const curtail = realtimeData?.curtailment_risk ?? 'Low'
  const response = realtimeData?.response_time_ms ?? 45
  const modelLabel = renewableData?.data_source === 'Open-Meteo live weather forecast'
    ? 'Live Open-Meteo Data'
    : 'Simulation Mode'

  return (
    <div className="dashboard-card rounded-3xl p-8 flex flex-col gap-4 h-full">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-semibold text-slate-800 text-base">Grid Optimization Status</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time balancing · LSTM + Prophet/MLP · <span className={renewableData?.data_source ? 'text-emerald-500 font-medium' : 'text-amber-500'}>{modelLabel}</span>
          </p>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-600 text-xs font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          AI Balancing Active
        </div>
      </div>

      {/* Custom legend */}
      <div className="flex gap-5">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="inline-block w-5 h-0.5 bg-blue-500 rounded" />
          Predicted Generation
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <svg width="20" height="4">
            <line x1="0" y1="2" x2="20" y2="2" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5,3" />
          </svg>
          Actual Demand
        </div>
        <span className="ml-auto text-xs text-slate-400">Last 24 Hours</span>
      </div>

      {/* Chart */}
      <div className="h-52">
        <Line data={data} options={options} />
      </div>

      {/* Stats row — matching reference */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8">
        {[
          { label: 'Peak Efficiency', value: `${peakEff}%`, color: 'text-slate-900' },
          { label: 'Curtailment Risk', value: curtail, color: curtail === 'Low' ? 'text-emerald-600' : 'text-amber-500' },
          { label: 'Storage Level', value: `${storage}%`, color: 'text-slate-900' },
          { label: 'Response Time', value: `${response}ms`, color: 'text-slate-900' },
        ].map(({ label, value, color }) => (
          <div key={label} className="p-4 rounded-xl bg-white/40 border border-white/60">
            <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">{label}</p>
            <p className={`text-xl font-bold mt-1 ${color}`}>{value}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ── Environmental Impact Panel ───────────────────────────────────────── */
function EnvironmentalImpactPanel({ realtimeData }) {
  const renewablePct = 75
  const co2Prevented = 2.4
  const treeEquivalent = 142

  const donutData = {
    datasets: [{
      data: [renewablePct, 100 - renewablePct],
      backgroundColor: ['#10b981', '#e2e8f0'],
      borderWidth: 0,
      hoverOffset: 0,
    }],
  }
  const donutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '78%',
    plugins: { legend: { display: false }, tooltip: { enabled: false } },
    animation: { duration: 800 },
  }

  return (
    <div className="glass-card rounded-3xl p-6">
      <h3 className="font-semibold text-slate-700 mb-5 text-sm uppercase tracking-wider">Environmental Impact</h3>

      {/* Gauge */}
      <div className="flex items-center gap-5 mb-5">
        <div className="relative w-24 h-24 flex-shrink-0">
          <Doughnut data={donutData} options={donutOptions} />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className="text-xl font-extrabold text-emerald-500">{renewablePct}%</div>
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-400 uppercase tracking-wider mb-0.5">Renewable Mix</div>
          <div className="text-emerald-600 font-bold text-lg">High Yield</div>
          <div className="text-xs text-slate-400 mt-1">vs 62% month average</div>
        </div>
      </div>

      {/* Metrics */}
      <div className="space-y-3">
        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
          <div className="flex items-center gap-2.5">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
            <span className="text-sm text-slate-600 font-medium">CO2 Prevented</span>
          </div>
          <span className="font-bold text-slate-800 text-sm">{co2Prevented} Tons</span>
        </div>

        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
          <div className="flex items-center gap-2.5">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2">
              <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z" />
              <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
            </svg>
            <span className="text-sm text-slate-600 font-medium">Tree Equivalent</span>
          </div>
          <span className="font-bold text-slate-800 text-sm">{treeEquivalent} Units</span>
        </div>
      </div>
    </div>
  )
}

/* ── Main Dashboard ────────────────────────────────────────────────────── */
export default function Dashboard() {
  const [realtimeData, setRealtimeData] = useState(null)
  const [optimizationData, setOptimizationData] = useState(null)
  const [renewableData, setRenewableData] = useState(null)
  const [demandData, setDemandData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [lastUpdated, setLastUpdated] = useState(null)

  const loadAll = useCallback(async () => {
    try {
      const [rt, opt, ren, dem] = await Promise.allSettled([
        fetchRealtimeData(),
        fetchOptimization(),
        fetchRenewableForecast(),
        fetchDemandForecast(),
      ])
      if (rt.status === 'fulfilled') setRealtimeData(rt.value)
      if (opt.status === 'fulfilled') setOptimizationData(opt.value)
      if (ren.status === 'fulfilled') setRenewableData(ren.value)
      if (dem.status === 'fulfilled') setDemandData(dem.value)
      setLastUpdated(new Date().toLocaleTimeString())
    } catch (err) {
      console.warn('Dashboard load error:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAll()
    const interval = setInterval(loadAll, 30000) // refresh every 30s
    return () => clearInterval(interval)
  }, [loadAll])

  return (
    <div className="bg-dashboard text-slate-800">
      {/* Colour shard background decorations */}
      <div style={{ position: 'fixed', inset: 0, zIndex: 0, overflow: 'hidden', pointerEvents: 'none' }}>
        <div className="shard" style={{ top: '-10%', left: '-10%', width: '50%', height: '50%', background: '#38bdf8' }} />
        <div className="shard" style={{ bottom: '-10%', right: '-10%', width: '45%', height: '45%', background: '#10b981' }} />
        <div className="shard" style={{ top: '30%', right: '10%', width: '30%', height: '30%', background: '#eab308' }} />
      </div>
      <div style={{ position: 'relative', zIndex: 1 }}>
      <AppNavbar />

      <main className="p-8 max-w-[1600px] mx-auto space-y-8 relative">
        {/* Header row */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-800">Energy Dashboard</h1>
            <p className="text-xs text-slate-400 mt-0.5">Real-time grid intelligence & optimization</p>
          </div>
          <div className="flex items-center gap-3">
            {lastUpdated && (
              <span className="text-xs text-slate-400">Last updated: {lastUpdated}</span>
            )}
            <button
              onClick={loadAll}
              className="flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700 px-3 py-1.5 rounded-lg hover:bg-white transition-all"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M23 4v6h-6M1 20v-6h6" />
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
              Refresh
            </button>
          </div>
        </div>

        {/* Metric cards */}
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="metric-card animate-pulse">
                <div className="h-4 w-24 bg-slate-200 rounded mb-3" />
                <div className="h-8 w-20 bg-slate-200 rounded mb-2" />
                <div className="h-3 w-28 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : (
          <EnergyOverview data={realtimeData} />
        )}

        {/* Main content: Grid chart + side panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Grid optimization chart — takes 8/12 */}
          <div className="lg:col-span-8 space-y-8">
            <GridOptimizationChart
              realtimeData={realtimeData}
              renewableData={renewableData}
              demandData={demandData}
            />
          </div>

          {/* Right side panel — takes 4/12 */}
          <div className="lg:col-span-4 space-y-8">
            <OptimizationPanel data={optimizationData} />
            <EnvironmentalImpactPanel realtimeData={realtimeData} />
          </div>
        </div>

        {/* Forecast charts row */}
        <div className="grid lg:grid-cols-2 gap-8">
          <RenewableForecastChart data={renewableData} />
          <DemandForecastChart data={demandData} />
        </div>

        {/* ── Schedule CTA Banner ────────────────────────────────────── */}
        <div className="animate-slide-up relative overflow-hidden rounded-3xl p-8"
          style={{
            background: 'linear-gradient(135deg, rgba(16,185,129,0.12) 0%, rgba(56,189,248,0.10) 50%, rgba(139,92,246,0.08) 100%)',
            border: '1px solid rgba(16,185,129,0.2)',
          }}>
          {/* Decorative background circles */}
          <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full opacity-20"
            style={{ background: 'radial-gradient(circle, #10b981, transparent)' }} />
          <div className="absolute -left-8 -bottom-8 w-40 h-40 rounded-full opacity-15"
            style={{ background: 'radial-gradient(circle, #38bdf8, transparent)' }} />

          <div className="relative flex flex-col lg:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              {/* Battery icon */}
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-500 flex items-center justify-center shadow-xl shadow-emerald-500/30 flex-shrink-0">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="1" y="6" width="15" height="14" rx="2" />
                  <path d="m16 6 4-4 2 2-3.5 3.5" />
                  <path d="m8 10.86.93 2.33" />
                  <path d="m4 15.4 1.6-1.6 1.6 1.6" />
                  <path d="m10 17-1.6-1.6" />
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-slate-800 mb-1">
                  🆕 24-Hour Battery Dispatch Schedule
                </h3>
                <p className="text-sm text-slate-500 max-w-xl leading-relaxed">
                  See exactly when to run your <strong className="text-slate-700">EV charger, air conditioner, washing machine, microwave</strong> — 
                  powered by multi-period OR-Tools optimization with live Solar + Wind forecasts.
                </p>
              </div>
            </div>

            {/* Appliance badges preview */}
            <div className="flex flex-col items-end gap-3 flex-shrink-0">
              <div className="flex flex-wrap gap-2 justify-end">
                {[
                  { label: '🚗 EV Charge',   color: '#3b82f6' },
                  { label: '❄️ AC',           color: '#06b6d4' },
                  { label: '👕 Washing',       color: '#8b5cf6' },
                  { label: '⚡ Microwave',     color: '#eab308' },
                  { label: '🌡️ Water Heater', color: '#f97316' },
                ].map(({ label, color }) => (
                  <span key={label} className="text-xs font-bold px-3 py-1 rounded-full"
                    style={{ background: `${color}18`, color, border: `1px solid ${color}30` }}>
                    {label}
                  </span>
                ))}
              </div>
              <Link
                to="/schedule"
                className="flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-white shadow-lg transition-all duration-200 hover:scale-105 active:scale-95"
                style={{ background: 'linear-gradient(135deg, #10b981, #38bdf8)', boxShadow: '0 8px 24px rgba(16,185,129,0.35)' }}
              >
                Open Dispatch Schedule
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </Link>
            </div>
          </div>
        </div>
      </main>

      <footer className="text-center py-5 text-xs text-slate-400 border-t border-slate-200/50 mt-4">
        © 2026 Energenious AI — Advanced Grid Intelligence &amp; Visualization
      </footer>
      </div>
    </div>
  )
}
