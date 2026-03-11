import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

export function Logo({ dark = false }) {
  return (
    <div className="flex items-center gap-2 select-none">
      <div className="w-8 h-8 bg-gradient-to-tr from-sky-500 to-emerald-500 rounded-lg flex-shrink-0" />
      <span className={`text-2xl font-bold tracking-tight ${dark ? 'text-slate-900' : 'text-white'}`}>
        Energenious<span className={dark ? 'text-sky-500' : 'text-sky-400'}>AI</span>
      </span>
    </div>
  )
}

export default function HomeNavbar() {
  const [scrolled, setScrolled] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 50)
    window.addEventListener('scroll', fn)
    return () => window.removeEventListener('scroll', fn)
  }, [])

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <nav className={`fixed w-full z-50 top-0 transition-all duration-300 border-b ${scrolled ? 'bg-slate-900/80 backdrop-blur-md border-white/10 shadow-lg' : 'bg-transparent border-transparent'}`}>
      <div className="max-w-7xl mx-auto px-6 lg:px-8 py-4 flex justify-between items-center">
        <Logo />

        <div className="hidden md:flex gap-8 text-sm font-medium uppercase tracking-widest">
          {[
            ['How it Works', 'how-it-works'],
            ['Optimization', 'optimization'],
            ['Our Mission', 'mission'],
          ].map(([label, id]) => (
            <button
              key={id}
              onClick={() => scrollTo(id)}
              className="text-slate-300 hover:text-sky-400 transition-colors"
            >
              {label}
            </button>
          ))}
        </div>

        <button
          onClick={() => navigate('/dashboard')}
          className="bg-sky-500 hover:bg-sky-400 active:scale-95 text-white px-6 py-2 rounded-full font-semibold transition-all"
        >
          Get Started
        </button>
      </div>
    </nav>
  )
}
