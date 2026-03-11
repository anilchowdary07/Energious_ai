/**
 * Dashboard — Main application screen matching the design reference.
 * Light theme with gradient background.
 * Layout: AppNavbar → 4 Metric Cards → Grid Chart + Smart Side Panel → Forecasts
 */
import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, PointElement, LineElement,
  Filler, Tooltip, Legend, ArcElement,
} from 'chart.js'
import { Line, Doughnut } from 'react-chartjs-2'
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

const USER_AVATAR = 'https://lh3.googleusercontent.com/aida-public/AB6AXuBCJRGrhRQxlJNYAwSrBUVBqXwbft5tyYcG1p902mXtjwsIQQmv-VUms6blaV-1GsjAXrBQIRug3kzAA_lXc2aCd7S0ATdZfXZOVY8B2ib-QCr7NFXoiT0TznlZgt2mtap6qD6N_iuF_Ep-gsRQ-vKn8uuN9s3dizh2Z_8gXr_jrD60s4eUaon7GaY7MXVGl5dTwsVOFhsYFkVWdDd1i-D2Z817Ekhjlh9Z1ZcQiwV7scGEG5UGXX5Pi4mJlH1q42kErWtKxVutibY7'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend, ArcElement)

/* ── App Navbar ──────────────────────────────────────────────────────── */
function AppNavbar() {
  const navigate = useNavigate()
  const links = [
    { label: 'Dashboard', to: '/dashboard' },
    { label: 'Analytics', to: '/dashboard' },
    { label: 'Forecasts', to: '/dashboard' },
    { label: 'Settings', to: '/profile' },
  ]

  return (
    <nav className="flex items-center justify-between px-8 py-4 border-b border-white/40 sticky top-0 z-50 bg-white/40 backdrop-blur-md">
      {/* Logo */}
      <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigate('/')}>
        <div className="w-10 h-10 bg-sky-500 rounded-lg flex items-center justify-center shadow-lg shadow-sky-500/20">
          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M13 10V3L4 14h7v7l9-11h-7z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
          </svg>
        </div>
        <span className="text-xl font-bold tracking-tight text-slate-900">
          Energenious <span className="text-sky-500">AI</span>
        </span>
      </div>

      {/* Nav links */}
      <div className="hidden md:flex items-center gap-8 text-sm font-semibold text-slate-500">
        {links.map(({ label, to }) => (
          <Link
            key={label}
            to={to}
            className={`hover:text-sky-500 transition-colors ${
              label === 'Dashboard' ? 'text-sky-600' : ''
            }`}
          >
            {label}
          </Link>
        ))}
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-4">
        <button className="p-2 rounded-full hover:bg-white/40 text-slate-500 transition-colors">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
          </svg>
        </button>
        <Link to="/profile">
          <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-sky-400 to-emerald-400 p-0.5">
            <div className="w-full h-full rounded-full bg-white flex items-center justify-center overflow-hidden">
              <img src={USER_AVATAR} alt="User Profile" className="w-full h-full object-cover" />
            </div>
          </div>
        </Link>
      </div>
    </nav>
  )
}

/* ── Grid Optimization Chart (main panel) ─────────────────────────────── */
function GridOptimizationChart({ realtimeData }) {
  const labels = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`)

  // Predictive generation follows solar bell curve
  const predicted = labels.map((_, h) => {
    const solar = Math.max(0, Math.sin(Math.PI * (h - 6) / 14)) * 8.5
    return +(solar + 4.2 + (Math.random() * 0.4 - 0.2)).toFixed(2)
  })

  // Actual demand — dual humped
  const actual = labels.map((_, h) => {
    const morning = Math.exp(-((h - 9) ** 2) / 8) * 4
    const evening = Math.exp(-((h - 19) ** 2) / 6) * 5
    return +(8 + morning + evening + (Math.random() * 0.6 - 0.3)).toFixed(2)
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

  return (
    <div className="dashboard-card rounded-3xl p-8 flex flex-col gap-4 h-full">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-semibold text-slate-800 text-base">Grid Optimization Status</h3>
          <p className="text-xs text-slate-400 mt-0.5">Real-time balancing and distribution monitoring</p>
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
            <GridOptimizationChart realtimeData={realtimeData} />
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
      </main>

      <footer className="text-center py-5 text-xs text-slate-400 border-t border-slate-200/50 mt-4">
        © 2026 Energenious AI — Advanced Grid Intelligence &amp; Visualization
      </footer>
      </div>
    </div>
  )
}
