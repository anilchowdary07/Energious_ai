/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'energy-dark': '#040c18',
        'energy-navy': '#071427',
        'energy-blue': '#0a1f38',
        'energy-card': '#0d1b2e',
        'energy-teal': '#00d4ff',
        'energy-cyan': '#06b6d4',
        'energy-green': '#10b981',
        'energy-orange': '#f97316',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      backgroundImage: {
        'hero-gradient': 'linear-gradient(180deg, #040c18 0%, #071427 50%, #0a1a35 100%)',
        'card-gradient': 'linear-gradient(135deg, #0d1b2e 0%, #0f2035 100%)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'glow': 'glow 2s ease-in-out infinite alternate',
      },
      keyframes: {
        glow: {
          '0%': { boxShadow: '0 0 5px rgba(0, 212, 255, 0.3)' },
          '100%': { boxShadow: '0 0 20px rgba(0, 212, 255, 0.6)' },
        }
      }
    },
  },
  plugins: [],
}
