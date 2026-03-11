import { useNavigate } from 'react-router-dom'
import AppNavbar from '../components/Navbar'
import Footer from '../components/Footer'

/* ── SVG Icons ─────────────────────────────────────────────────────────── */
function IconBarChart() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#06b6d4" strokeWidth="2" strokeLinecap="round">
      <rect x="18" y="3" width="4" height="18" rx="1" />
      <rect x="10" y="8" width="4" height="13" rx="1" />
      <rect x="2" y="13" width="4" height="8" rx="1" />
    </svg>
  )
}
function IconZap() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  )
}
function IconClock() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#34d399" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  )
}
function IconCheck() {
  return (
    <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor" className="text-slate-900">
      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
    </svg>
  )
}

const HERO_IMG = '/hero.jpg'
const SOLAR_IMG = 'https://lh3.googleusercontent.com/aida-public/AB6AXuD_BlKy5aYRMa8nfUt4JF1qcxFyZHs-wLJIPBmTR1nozBh82qYxjr2JrqZsRAlMBaDq0dNeao4Vrl1cHuRJhg0s-6GHhli3PStbLBX8dIIMUdRGw8Su0vcZDrfeNtkxj4WWTQfhzf52IDRJpphdyWqLsY-eV14GB6CdqPOUifHBx_VAprH9JEoTnPdqhIDaoPGTjhc2Qo4cHv3oY9ueX-V7E5oxnHnJy12xSYou5Jb3qcy8OkBqFgIvbQF4VeFpckiM_nRGa2tRC2_R'

/* ── Feature Card ──────────────────────────────────────────────────────── */
function FeatureCard({ icon, title, desc, accent = 'blue' }) {
  const bg = { blue: 'rgba(14,165,233,0.05)', green: 'rgba(16,185,129,0.05)', purple: 'rgba(139,92,246,0.05)' }[accent]
  return (
    <div
      className="glass-dark rounded-3xl p-8 flex flex-col gap-5 hover:translate-y-[-2px] transition-transform duration-200"
      style={{ background: bg }}
    >
      <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: 'rgba(14,165,233,0.15)' }}>
        {icon}
      </div>
      <div>
        <h3 className="text-white font-bold text-xl mb-3">{title}</h3>
        <p className="text-slate-400 leading-relaxed">{desc}</p>
      </div>
    </div>
  )
}

/* ── Home Page ──────────────────────────────────────────────────────────── */
export default function Home() {
  const navigate = useNavigate()

  const stats = [
    { value: '150+', label: 'Grid Partners' },
    { value: '45%', label: 'Efficiency Gain' },
    { value: '1.2GW', label: 'Power Managed' },
    { value: '24/7', label: 'AI Monitoring' },
  ]

  return (
    <div className="min-h-screen bg-slate-900">
      <AppNavbar />

      {/* ── Hero ──────────────────────────────────────────────────────── */}
      <section className="relative flex items-center overflow-hidden" style={{ minHeight: 'calc(100vh - 64px)' }}>
        {/* Real wind-turbine photo */}
        <div className="absolute inset-0 z-0">
          <img
            src={HERO_IMG}
            alt="Wind turbines in a sunset landscape"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 hero-gradient" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-8 pt-8 w-full">
          <div className="max-w-xl lg:max-w-2xl">
            <h1 className="text-5xl md:text-7xl font-bold leading-tight mb-6 text-white">
              Intelligence for a{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-400 to-emerald-400">
                Renewable World
              </span>
            </h1>
            <p className="text-lg md:text-xl text-slate-300 mb-10 max-w-2xl leading-relaxed">
              The next generation of renewable energy optimization. Using advanced AI to forecast, manage, and distribute clean energy with unprecedented precision.
            </p>
            <div className="flex flex-col sm:flex-row gap-4">
              <button
                onClick={() => navigate('/dashboard')}
                className="bg-white text-slate-900 px-8 py-4 rounded-xl font-bold text-lg hover:bg-emerald-400 hover:text-white transition-all"
              >
                Explore Platform
              </button>
              <button className="glass-dark px-8 py-4 rounded-xl font-bold text-lg hover:bg-white/10 transition-all border border-white/20">
                Watch Video
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ── Forecasting ───────────────────────────────────────────────── */}
      <section id="how-it-works" className="py-24 relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="text-center mb-16">
            <span className="text-sky-400 font-bold tracking-widest uppercase text-sm">Forecasting</span>
            <h2 className="text-4xl md:text-5xl font-bold mt-4 text-white">ML-Driven Energy Intelligence</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            <FeatureCard
              accent="blue"
              icon={<IconBarChart />}
              title="Real-time Data Intake"
              desc="Continuous monitoring of weather patterns, grid loads, and production metrics from thousands of IoT nodes."
            />
            <FeatureCard
              accent="blue"
              icon={<IconZap />}
              title="Predictive Analysis"
              desc="Our proprietary ML models predict generation capacity with 99.4% accuracy up to 72 hours in advance."
            />
            <FeatureCard
              accent="blue"
              icon={<IconClock />}
              title="Automated Response"
              desc="Autonomous adjustment of storage and distribution levels to minimize waste and maximize efficiency."
            />
          </div>
        </div>
      </section>

      {/* ── Smart Grid ────────────────────────────────────────────────── */}
      <section id="optimization" className="py-24 bg-slate-950/50">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row items-center gap-16">
            <div className="lg:w-1/2">
              <span className="text-emerald-400 font-bold tracking-widest uppercase text-sm">Smart Grid</span>
              <h2 className="text-4xl md:text-5xl font-bold mt-4 mb-8 text-white">
                Seamless Allocation &amp; Distribution
              </h2>
              <div className="space-y-6">
                {[
                  { title: 'Dynamic Load Balancing:', body: "Instantly reroute power to where it's needed most during peak demands." },
                  { title: 'Storage Management:', body: 'Intelligent charging/discharging cycles for BESS (Battery Energy Storage Systems).' },
                  { title: 'Carbon Footprint Tracking:', body: 'Verifiable, real-time data on the carbon offset of every Megawatt distributed.' },
                ].map(({ title, body }) => (
                  <div key={title} className="flex gap-4">
                    <div className="mt-1 flex-shrink-0 w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center">
                      <IconCheck />
                    </div>
                    <p className="text-slate-300"><strong className="text-white">{title}</strong> {body}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="lg:w-1/2 relative">
              <div className="glass-dark p-4 rounded-3xl relative z-10" style={{ background: 'rgba(16,185,129,0.05)' }}>
                <img
                  src={SOLAR_IMG}
                  alt="Solar farm panels reflecting blue sky"
                  className="rounded-2xl w-full h-96 object-cover grayscale-[20%] hover:grayscale-0 transition-all duration-700"
                />
              </div>
              <div className="absolute -top-10 -right-10 w-64 h-64 bg-emerald-500/20 rounded-full blur-[100px] -z-10" />
              <div className="absolute -bottom-10 -left-10 w-64 h-64 bg-sky-500/20 rounded-full blur-[100px] -z-10" />
            </div>
          </div>
        </div>
      </section>

      {/* ── Mission ───────────────────────────────────────────────────── */}
      <section id="mission" className="py-24 relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="glass-dark p-12 md:p-20 rounded-[3rem] text-center relative z-10 border border-yellow-500/20" style={{ background: 'rgba(245,158,11,0.05)' }}>
            <span className="text-amber-400 font-bold tracking-widest uppercase text-sm">Our Mission</span>
            <h2 className="text-4xl md:text-6xl font-bold mt-6 mb-8 max-w-4xl mx-auto leading-tight text-white">
              Empowering the Planet with Intelligent Energy
            </h2>
            <p className="text-xl text-slate-300 max-w-2xl mx-auto mb-12">
              We believe that a sustainable future is not just about producing clean energy, but about managing it brilliantly. Energenious AI is committed to eliminating energy waste through technology.
            </p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
              {stats.map(({ value, label }) => (
                <div key={label} className="space-y-2">
                  <div className="text-3xl font-bold text-amber-400">{value}</div>
                  <div className="text-sm text-slate-400 uppercase tracking-widest">{label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}
