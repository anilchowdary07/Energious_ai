/**
 * DemandForecastChart — 24-hour electricity demand bar chart.
 * Highlights peak demand hours. Uses Prophet + OpenSTEF data.
 */
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from 'chart.js'
import { Bar } from 'react-chartjs-2'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend)

const DEFAULT_DEMAND = [
  32, 30, 29, 28, 29, 31, 36, 42, 48, 50, 51, 52,
  51, 50, 49, 50, 52, 56, 61, 62, 58, 50, 42, 36,
]

export default function DemandForecastChart({ data }) {
  const hourly = data?.hourly_forecast ?? []

  const labels = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`)

  const demand = hourly.length
    ? hourly.map((h) => h.demand_kwh ?? h.grid_load_kwh)
    : DEFAULT_DEMAND

  const peakIdx = demand.indexOf(Math.max(...demand))

  const backgroundColors = demand.map((_, i) =>
    i === peakIdx
      ? 'rgba(239, 68, 68, 0.75)'
      : 'rgba(99, 102, 241, 0.55)',
  )
  const hoverColors = demand.map((_, i) =>
    i === peakIdx ? 'rgba(239, 68, 68, 0.9)' : 'rgba(99, 102, 241, 0.8)',
  )

  const chartData = {
    labels,
    datasets: [
      {
        label: 'Demand (kWh)',
        data: demand,
        backgroundColor: backgroundColors,
        hoverBackgroundColor: hoverColors,
        borderRadius: 4,
        borderSkipped: false,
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
        callbacks: {
          label: (ctx) => ` Demand: ${ctx.parsed.y.toFixed(1)} kWh`,
          afterLabel: (ctx) =>
            ctx.dataIndex === peakIdx ? ' ⚡ Peak hour' : '',
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: {
          color: '#94a3b8',
          font: { size: 10, family: 'Inter' },
          maxTicksLimit: 8,
          maxRotation: 0,
        },
      },
      y: {
        grid: { color: 'rgba(148, 163, 184, 0.1)' },
        ticks: {
          color: '#94a3b8',
          font: { size: 11, family: 'Inter' },
          callback: (v) => `${v} kWh`,
        },
        beginAtZero: true,
      },
    },
  }

  const summary = data?.summary ?? data?.grid_summary
  const total = summary?.total_demand_kwh ?? summary?.total_grid_load_kwh ?? demand.reduce((a, b) => a + b, 0).toFixed(0)
  const peak = summary?.peak_demand_kwh ?? summary?.peak_grid_load_kwh ?? Math.max(...demand).toFixed(1)
  const avg = summary?.average_demand_kwh ?? (demand.reduce((a, b) => a + b, 0) / demand.length).toFixed(1)

  return (
    <div className="dashboard-card h-full flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-slate-800">Demand Forecast</h3>
          <p className="text-xs text-slate-400 mt-0.5">24-hour electricity demand (Prophet + OpenSTEF)</p>
        </div>
        <span className="text-xs px-2.5 py-1 rounded-full bg-violet-50 text-violet-600 font-medium">
          Peak: {String(peakIdx).padStart(2, '0')}:00
        </span>
      </div>

      <div className="h-52">
        <Bar data={chartData} options={options} />
      </div>

      <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-100">
        <div className="text-center">
          <div className="text-xl font-bold text-slate-700">{Number(total).toFixed(0)}</div>
          <div className="text-xs text-slate-400 mt-0.5">Total (kWh)</div>
        </div>
        <div className="text-center">
          <div className="text-xl font-bold text-rose-500">{Number(peak).toFixed(1)}</div>
          <div className="text-xs text-slate-400 mt-0.5">Peak (kWh)</div>
        </div>
        <div className="text-center">
          <div className="text-xl font-bold text-indigo-500">{Number(avg).toFixed(1)}</div>
          <div className="text-xs text-slate-400 mt-0.5">Average (kWh)</div>
        </div>
      </div>
    </div>
  )
}
