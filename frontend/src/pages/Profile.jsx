/**
 * Profile — User energy profile for Rahul (solar prosumer).
 * Shows solar generation, consumption, battery status, AI recommendations.
 */
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { fetchUserEnergy, fetchUserStats } from '../services/api'

function ProfileNavbar() {
  return (
    <nav className="bg-white border-b border-slate-100 sticky top-0 z-40 shadow-sm">
      <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5">
          <svg width="30" height="30" viewBox="0 0 34 34" fill="none">
            <rect width="34" height="34" rx="8" fill="url(#prLg)" />
            <path d="M17 7L11 20h5l-2 7 10-14h-6l3-6z" fill="white" />
            <defs>
              <linearGradient id="prLg" x1="0" y1="0" x2="34" y2="34">
                <stop stopColor="#06b6d4" />
                <stop offset="1" stopColor="#0ea5e9" />
              </linearGradient>
            </defs>
          </svg>
          <span className="font-bold text-slate-800 text-base">
            Energenious<span className="text-cyan-500">AI</span>
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <Link to="/dashboard" className="text-sm text-slate-500 hover:text-slate-800">Dashboard</Link>
          <Link to="/marketplace" className="text-sm text-slate-500 hover:text-slate-800">Marketplace</Link>
        </div>
      </div>
    </nav>
  )
}

function BatteryIndicator({ pct }) {
  const color = pct > 70 ? '#10b981' : pct > 30 ? '#f59e0b' : '#ef4444'
  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-1">
        {[...Array(5)].map((_, i) => (
          <div
            key={i}
            className="w-4 h-7 rounded-sm border-2 border-slate-200"
            style={{
              background: i < Math.round(pct / 20) ? color : 'transparent',
              borderColor: i < Math.round(pct / 20) ? color : '#e2e8f0',
            }}
          />
        ))}
        <div className="w-1.5 h-3 rounded-r-sm" style={{ background: color }} />
      </div>
      <span className="font-bold text-slate-700" style={{ color }}>{pct}%</span>
    </div>
  )
}

function StatCard({ label, value, unit, color = 'text-slate-800', icon }) {
  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
      <div className="flex items-center gap-2 text-xs text-slate-400 mb-2 font-semibold uppercase tracking-wide">
        {icon}
        {label}
      </div>
      <div className={`text-2xl font-extrabold ${color}`}>
        {value}
        {unit && <span className="text-base text-slate-400 font-medium ml-1">{unit}</span>}
      </div>
    </div>
  )
}

export default function Profile() {
  const [energy, setEnergy] = useState(null)
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.allSettled([fetchUserEnergy('U101'), fetchUserStats('U101')])
      .then(([e, s]) => {
        if (e.status === 'fulfilled') setEnergy(e.value)
        if (s.status === 'fulfilled') setStats(s.value)
      })
      .catch(console.warn)
      .finally(() => setLoading(false))
  }, [])

  const e = energy?.energy ?? {}

  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(135deg, #f0f9ff 0%, #f8fafc 100%)' }}>
      <ProfileNavbar />

      <main className="max-w-5xl mx-auto px-4 md:px-6 py-8 flex flex-col gap-6">
        {/* Profile card */}
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100">
          <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center text-white text-2xl font-extrabold shadow-lg">
              R
            </div>
            <div className="flex-1">
              <h1 className="text-xl font-bold text-slate-800">{energy?.name ?? 'Rahul'}</h1>
              <p className="text-slate-400 text-sm mt-0.5">
                Solar Prosumer · {energy?.location ?? 'Zone A'} · User ID: {energy?.user_id ?? 'U101'}
              </p>
              <div className="flex flex-wrap gap-2 mt-3">
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-600">Solar Owner</span>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-600">Grid Connected</span>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-600">Marketplace Active</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-400">Self-Sufficiency</div>
              <div className="text-2xl font-extrabold text-emerald-500">
                {stats?.renewable_self_sufficiency_pct ?? 82}%
              </div>
            </div>
          </div>
        </div>

        {/* Today's snapshot */}
        <div>
          <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-3">Today's Energy Snapshot</h2>
          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-white rounded-2xl p-5 animate-pulse">
                  <div className="h-3 w-20 bg-slate-200 rounded mb-3" />
                  <div className="h-7 w-16 bg-slate-200 rounded" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard
                label="Solar Generation"
                value={e.solar_generation_kwh ?? 10}
                unit="kWh"
                color="text-amber-500"
                icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="#f59e0b"><circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" stroke="#f59e0b" strokeWidth="2" /><line x1="12" y1="21" x2="12" y2="23" stroke="#f59e0b" strokeWidth="2" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" stroke="#f59e0b" strokeWidth="2" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" stroke="#f59e0b" strokeWidth="2" /></svg>}
              />
              <StatCard
                label="Home Consumption"
                value={e.home_consumption_kwh ?? 6}
                unit="kWh"
                color="text-indigo-500"
                icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>}
              />
              <StatCard
                label="Surplus Energy"
                value={e.surplus_energy_kwh ?? 4}
                unit="kWh"
                color="text-emerald-500"
                icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /></svg>}
              />
              <StatCard
                label="Marketplace Sale"
                value={e.marketplace_sold_kwh ?? 2}
                unit="kWh"
                color="text-cyan-500"
                icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#06b6d4" strokeWidth="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><line x1="3" y1="6" x2="21" y2="6" /></svg>}
              />
            </div>
          )}
        </div>

        {/* Battery & optimization row */}
        <div className="grid md:grid-cols-2 gap-5">
          {/* Battery */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
            <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4">Battery Status</h3>
            <BatteryIndicator pct={e.battery_charge_percent ?? 75} />
            <div className="mt-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Stored</span>
                <span className="font-semibold text-slate-700">{e.battery_stored_kwh ?? 2} kWh</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Net metering credit</span>
                <span className="font-semibold text-emerald-600">${e.net_metering_credit_usd ?? 0.17}</span>
              </div>
            </div>
          </div>

          {/* Savings */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
            <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4">Environmental Savings</h3>
            <div className="space-y-3">
              {[
                { label: 'CO₂ Offset', value: `${energy?.savings?.co2_offset_kg ?? 2.3} kg`, color: 'text-emerald-500' },
                { label: 'Trees Equivalent', value: `${energy?.savings?.trees_equivalent ?? 0.11} trees`, color: 'text-green-500' },
                { label: 'Cost Savings', value: `$${energy?.savings?.cost_savings_usd ?? 1.2}`, color: 'text-amber-500' },
              ].map(({ label, value, color }) => (
                <div key={label} className="flex justify-between items-center">
                  <span className="text-sm text-slate-400">{label}</span>
                  <span className={`font-bold text-base ${color}`}>{value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* AI Recommendations */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
          <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4">
            AI Recommendations
          </h3>
          <div className="space-y-3">
            {(energy?.recommendations ?? [
              'Run heavy appliances between 12 PM – 2 PM during solar peak.',
              'Battery is charged — consider selling surplus to the marketplace.',
              'Enable EV charging at 13:00 today for maximum solar utilization.',
            ]).map((rec, i) => (
              <div key={i} className="flex gap-3 p-3.5 rounded-xl bg-gradient-to-r from-cyan-50 to-blue-50 border border-cyan-100">
                <div className="w-5 h-5 rounded-full bg-cyan-500 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="white">
                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                  </svg>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{rec}</p>
              </div>
            ))}
          </div>
        </div>

        {/* 30-day stats */}
        {stats && (
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
            <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4">30-Day Summary</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {[
                { label: 'Total Solar', value: `${stats.total_solar_kwh} kWh`, color: 'text-amber-500' },
                { label: 'Total Consumed', value: `${stats.total_consumption_kwh} kWh`, color: 'text-indigo-500' },
                { label: 'Energy Sold', value: `${stats.total_sold_kwh} kWh`, color: 'text-cyan-500' },
                { label: 'CO₂ Offset', value: `${stats.total_co2_offset_kg} kg`, color: 'text-emerald-500' },
                { label: 'Daily Avg', value: `${stats.average_daily_generation_kwh} kWh`, color: 'text-slate-700' },
                { label: 'Peak Day', value: `${stats.peak_generation_kwh} kWh`, color: 'text-rose-500' },
              ].map(({ label, value, color }) => (
                <div key={label} className="p-3 rounded-xl bg-slate-50">
                  <div className="text-xs text-slate-400 mb-1">{label}</div>
                  <div className={`text-base font-bold ${color}`}>{value}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      <footer className="text-center py-5 text-xs text-slate-400 border-t border-slate-100 bg-white mt-4">
        © 2026 Energenious AI — Smart Energy for Every Home
      </footer>
    </div>
  )
}
