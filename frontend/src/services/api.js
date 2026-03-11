/**
 * Energenious AI — API Service Layer
 * All backend calls go through this module.
 * BASE_URL proxied by Vite → http://localhost:8000
 */
import axios from 'axios'

const BASE_URL = '/api'

const client = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

// ── Response interceptor — normalize errors ──────────────────────────────────
client.interceptors.response.use(
  (res) => res.data,
  (err) => {
    const msg = err?.response?.data?.detail || err.message || 'Unknown error'
    console.error('[API Error]', msg)
    return Promise.reject(new Error(msg))
  },
)

// ── Endpoints ─────────────────────────────────────────────────────────────────

/** Renewable generation 24-hour forecast (LSTM) */
export const fetchRenewableForecast = () => client.get('/forecast/renewables')

/** Electricity demand 24-hour forecast (Prophet + OpenSTEF) */
export const fetchDemandForecast = () => client.get('/forecast/demand')

/** Real-time energy snapshot for dashboard metrics */
export const fetchRealtimeData = () => client.get('/forecast/realtime')

/** OR-Tools energy allocation optimization */
export const fetchOptimization = () => client.get('/optimize')

/** User energy stats, patterns & AI recommendations */
export const fetchUserEnergy = (userId = 'U101') =>
  client.get(`/user/energy?user_id=${userId}`)

/** User 30-day aggregated statistics */
export const fetchUserStats = (userId = 'U101') =>
  client.get(`/user/stats?user_id=${userId}`)

/** Active energy marketplace listings */
export const fetchMarketplace = () => client.get('/marketplace')

/** 24-hour multi-period battery dispatch schedule with appliance recommendations */
export const fetchSchedule = () => client.get('/optimize/schedule')

/** API health check */
export const checkHealth = () => client.get('/health')
