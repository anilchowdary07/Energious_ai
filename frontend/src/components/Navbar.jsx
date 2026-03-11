import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'

const USER_AVATAR =
  'https://lh3.googleusercontent.com/aida-public/AB6AXuBCJRGrhRQxlJNYAwSrBUVBqXwbft5tyYcG1p902mXtjwsIQQmv-VUms6blaV-1GsjAXrBQIRug3kzAA_lXc2aCd7S0ATdZfXZOVY8B2ib-QCr7NFXoiT0TznlZgt2mtap6qD6N_iuF_Ep-gsRQ-vKn8uuN9s3dizh2Z_8gXr_jrD60s4eUaon7GaY7MXVGl5dTwsVOFhsYFkVWdDd1i-D2Z817Ekhjlh9Z1ZcQiwV7scGEG5UGXX5Pi4mJlH1q42kErWtKxVutibY7'

const NAV_LINKS = [
  { label: 'Home',        to: '/' },
  { label: 'Dashboard',  to: '/dashboard' },
  { label: 'Schedule',   to: '/schedule' },
  { label: 'Marketplace', to: '/marketplace' },
  { label: 'Settings',   to: '/profile' },
]

export function Logo({ dark = false }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="w-9 h-9 bg-gradient-to-tr from-sky-500 to-emerald-500 rounded-lg flex items-center justify-center flex-shrink-0 shadow-md shadow-sky-500/20">
        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path d="M13 10V3L4 14h7v7l9-11h-7z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
        </svg>
      </div>
      <span className={`text-xl font-bold tracking-tight ${dark ? 'text-slate-900' : 'text-white'}`}>
        Energenious<span className={dark ? 'text-sky-500' : 'text-sky-400'}>AI</span>
      </span>
    </div>
  )
}

/* ── Theme toggle button (sun / moon) ─────────────────────────────────── */
function ThemeToggle() {
  const { dark, toggleDark } = useTheme()
  return (
    <button
      onClick={toggleDark}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={dark ? 'Light mode' : 'Dark mode'}
      className={`p-2 rounded-full transition-colors ${
        dark
          ? 'bg-slate-700 text-amber-400 hover:bg-slate-600'
          : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
      }`}
    >
      {dark ? (
        /* Sun icon */
        <svg className="w-4.5 h-4.5" width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="5" strokeWidth="2" />
          <line x1="12" y1="1" x2="12" y2="3" strokeWidth="2" strokeLinecap="round" />
          <line x1="12" y1="21" x2="12" y2="23" strokeWidth="2" strokeLinecap="round" />
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" strokeWidth="2" strokeLinecap="round" />
          <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" strokeWidth="2" strokeLinecap="round" />
          <line x1="1" y1="12" x2="3" y2="12" strokeWidth="2" strokeLinecap="round" />
          <line x1="21" y1="12" x2="23" y2="12" strokeWidth="2" strokeLinecap="round" />
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" strokeWidth="2" strokeLinecap="round" />
          <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" strokeWidth="2" strokeLinecap="round" />
        </svg>
      ) : (
        /* Moon icon */
        <svg className="w-4.5 h-4.5" width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  )
}

/**
 * Universal AppNavbar.
 * On "/" (Home): dark scroll-aware navbar (transparent → dark glass).
 * On /dashboard, /marketplace, /profile: light/dark adaptive + theme toggle.
 */
export default function AppNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const { pathname } = useLocation()
  const { dark } = useTheme()

  const isHome = pathname === '/'
  const isActive = (to) => (to === '/' ? pathname === '/' : pathname.startsWith(to))

  useEffect(() => {
    if (!isHome) return
    const fn = () => setScrolled(window.scrollY > 50)
    window.addEventListener('scroll', fn, { passive: true })
    return () => window.removeEventListener('scroll', fn)
  }, [isHome])

  /* ── Home page: dark scroll-aware navbar ─────── */
  if (isHome) {
    return (
      <nav
        className={`fixed w-full z-50 top-0 transition-all duration-300 border-b ${
          scrolled
            ? 'bg-slate-900/85 backdrop-blur-md border-white/10 shadow-lg'
            : 'bg-transparent border-transparent'
        }`}
      >
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-4 flex items-center justify-between gap-6">
          <Link to="/"><Logo /></Link>

          <div className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map(({ label, to }) => (
              <Link
                key={to}
                to={to}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                  to === '/'
                    ? 'text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                {label}
              </Link>
            ))}
          </div>

          <Link
            to="/dashboard"
            className="bg-sky-500 hover:bg-sky-400 active:scale-95 text-white px-5 py-2 rounded-full text-sm font-semibold transition-all shadow-md shadow-sky-500/30"
          >
            Get Started
          </Link>
        </div>
      </nav>
    )
  }

  /* ── Inner pages: light/dark adaptive + theme toggle ─── */
  const navBg = dark
    ? 'bg-slate-900/90 backdrop-blur-md border-slate-700/50 shadow-slate-900/40'
    : 'bg-white/90 backdrop-blur-md border-slate-200/60'

  const linkBase = dark ? 'text-slate-300 hover:text-white hover:bg-slate-800' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
  const linkActive = dark ? 'bg-slate-800 text-sky-400' : 'bg-sky-50 text-sky-600'

  return (
    <nav className={`sticky top-0 z-50 border-b shadow-sm ${navBg}`}>
      <div className="max-w-7xl mx-auto px-6 lg:px-8 py-3.5 flex items-center justify-between gap-6">

        {/* Logo */}
        <Link to="/" className="flex-shrink-0">
          <Logo dark={!dark} />
        </Link>

        {/* Center nav links — desktop */}
        <div className="hidden md:flex items-center gap-1">
          {NAV_LINKS.map(({ label, to }) => (
            <Link
              key={to}
              to={to}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                isActive(to) ? linkActive : linkBase
              }`}
            >
              {label}
            </Link>
          ))}
        </div>

        {/* Right: theme toggle + bell + avatar */}
        <div className="flex items-center gap-2">
          {/* Theme toggle — only on inner pages */}
          <ThemeToggle />

          {/* Notification bell */}
          <button
            className={`p-2 rounded-full transition-colors ${dark ? 'text-slate-400 hover:bg-slate-800' : 'text-slate-400 hover:bg-slate-100'}`}
            aria-label="Notifications"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
            </svg>
          </button>

          {/* Avatar */}
          <Link to="/profile">
            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-sky-400 to-emerald-400 p-0.5 cursor-pointer">
              <div className="w-full h-full rounded-full bg-white flex items-center justify-center overflow-hidden">
                <img
                  src={USER_AVATAR}
                  alt="Profile"
                  className="w-full h-full object-cover"
                  onError={(e) => { e.target.replaceWith(Object.assign(document.createElement('span'), { textContent: 'R', className: 'text-sm font-bold text-slate-600' })) }}
                />
              </div>
            </div>
          </Link>

          {/* Mobile hamburger */}
          <button
            className={`md:hidden p-2 rounded-lg transition-colors ${dark ? 'text-slate-400 hover:bg-slate-800' : 'text-slate-500 hover:bg-slate-100'}`}
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle menu"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {mobileOpen
                ? <path d="M6 18L18 6M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
                : <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
              }
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile dropdown */}
      {mobileOpen && (
        <div className={`md:hidden border-t px-6 py-4 flex flex-col gap-1 ${dark ? 'border-slate-700 bg-slate-900' : 'border-slate-100 bg-white'}`}>
          {NAV_LINKS.map(({ label, to }) => (
            <Link
              key={to}
              to={to}
              onClick={() => setMobileOpen(false)}
              className={`px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                isActive(to) ? linkActive : linkBase
              }`}
            >
              {label}
            </Link>
          ))}
        </div>
      )}
    </nav>
  )
}


