/**
 * Marketplace — Peer-to-peer renewable energy trading board.
 */
import { useState, useEffect } from 'react'
import { fetchMarketplace } from '../services/api'
import AppNavbar from '../components/Navbar'

const SOURCE_CONFIG = {
  solar: { color: '#f59e0b', bg: '#fffbeb', label: '☀ Solar' },
  wind:  { color: '#3b82f6', bg: '#eff6ff', label: '💨 Wind'  },
  hybrid:{ color: '#10b981', bg: '#ecfdf5', label: '⚡ Hybrid' },
}

function Badge({ source }) {
  const cfg = SOURCE_CONFIG[source] ?? SOURCE_CONFIG.hybrid
  return (
    <span className="text-xs font-semibold px-2.5 py-1 rounded-full"
          style={{ color: cfg.color, background: cfg.bg }}>
      {cfg.label}
    </span>
  )
}



export default function Marketplace() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [bought, setBought] = useState(new Set())

  useEffect(() => {
    fetchMarketplace()
      .then(setData)
      .catch(console.warn)
      .finally(() => setLoading(false))
  }, [])

  const listings = data?.listings ?? []
  const stats = data?.market_stats ?? {}
  const filtered = filter === 'all' ? listings : listings.filter((l) => l.source === filter)

  const handleBuy = (id) => {
    setBought((prev) => new Set(prev).add(id))
  }

  return (
    <div className="bg-dashboard min-h-screen">
      {/* Colour-shard background decorations */}
      <div style={{ position: 'fixed', inset: 0, zIndex: 0, overflow: 'hidden', pointerEvents: 'none' }}>
        <div className="shard" style={{ top: '-10%', left: '-10%', width: '50%', height: '50%', background: '#38bdf8' }} />
        <div className="shard" style={{ bottom: '-10%', right: '-10%', width: '45%', height: '45%', background: '#10b981' }} />
        <div className="shard" style={{ top: '30%', right: '10%', width: '30%', height: '30%', background: '#eab308' }} />
      </div>
      <div style={{ position: 'relative', zIndex: 1 }}>
      <AppNavbar />

      <main className="max-w-7xl mx-auto px-4 md:px-6 py-8 flex flex-col gap-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Energy Marketplace</h1>
          <p className="text-sm text-slate-400 mt-1">
            Buy and sell renewable energy directly from verified prosumers.
          </p>
        </div>

        {/* Market stats banner */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Market Price', value: `$${stats.current_price_kwh ?? 0.085}/kWh`, color: 'text-slate-800' },
            { label: 'Available', value: `${stats.total_available_kwh?.toFixed(1) ?? '—'} kWh`, color: 'text-emerald-600' },
            { label: 'Active Sellers', value: stats.active_sellers ?? '—', color: 'text-blue-600' },
            { label: 'Price Trend', value: stats.price_trend ?? 'stable', color: 'text-amber-600' },
          ].map(({ label, value, color }) => (
            <div key={label} className="glass-card rounded-2xl p-4">
              <div className="text-xs text-slate-400 mb-1">{label}</div>
              <div className={`text-xl font-bold ${color}`}>{value}</div>
            </div>
          ))}
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2 flex-wrap">
          {['all', 'solar', 'wind', 'hybrid'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
                filter === f
                  ? 'bg-cyan-500 text-white shadow-sm'
                  : 'glass-card text-slate-500 dark:text-slate-400 hover:border-sky-300 border border-slate-200/60'
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>

        {/* Listings grid */}
        {loading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="glass-card rounded-2xl p-5 animate-pulse">
                <div className="h-4 w-24 bg-slate-200/60 rounded mb-3" />
                <div className="h-8 w-32 bg-slate-200/60 rounded mb-2" />
                <div className="h-3 w-full bg-slate-100/60 rounded mt-4" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((listing) => {
              const isBought = bought.has(listing.id)
              return (
                <div
                  key={listing.id}
                  className={`glass-card rounded-2xl p-5 transition-all duration-300 ${
                    isBought ? 'border-emerald-400/40 dark:border-emerald-600/30' : 'hover:shadow-md'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <Badge source={listing.source} />
                    {listing.verified && (
                      <span className="flex items-center gap-1 text-xs text-emerald-600 font-semibold">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                        Verified
                      </span>
                    )}
                  </div>

                  <div className="mb-1">
                    <span className="text-2xl font-extrabold text-slate-800">{listing.energy_amount_kwh}</span>
                    <span className="text-slate-400 text-sm ml-1">kWh</span>
                  </div>
                  <div className="text-slate-500 text-sm mb-4">from {listing.seller_name}</div>

                  <div className="space-y-2 mb-4">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">Price</span>
                      <span className="font-semibold text-slate-700">${listing.price_per_kwh}/kWh</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">Total</span>
                      <span className="font-semibold text-emerald-600">
                        ${(listing.energy_amount_kwh * listing.price_per_kwh).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">CO₂ Saved</span>
                      <span className="font-semibold text-slate-600">{listing.co2_saved_kg} kg</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">Zone</span>
                      <span className="font-medium text-slate-600">{listing.location}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleBuy(listing.id)}
                    disabled={isBought}
                    className={`w-full py-2.5 rounded-xl text-sm font-semibold transition-all ${
                      isBought
                        ? 'bg-emerald-100 text-emerald-600 cursor-default'
                        : 'bg-gradient-to-r from-cyan-500 to-blue-500 text-white hover:from-cyan-400 hover:to-blue-400 shadow-sm hover:shadow-md'
                    }`}
                  >
                    {isBought ? '✓ Purchased' : 'Buy Energy'}
                  </button>
                </div>
              )
            })}
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="text-center py-16 text-slate-400">
            <svg className="mx-auto mb-4" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="12" cy="12" r="10" />
              <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
            </svg>
            <p className="text-sm">No listings found for the selected filter.</p>
          </div>
        )}
      </main>

      <footer className="text-center py-5 text-xs text-slate-400 border-t border-slate-200/30 mt-6">
        © 2026 Energenious AI — Decentralized Renewable Energy Trading
      </footer>
    </div>
    </div>
  )
}
