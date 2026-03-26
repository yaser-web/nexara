/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        nx: {
          bg: 'var(--nx-bg)',
          surface: 'var(--nx-surface)',
          surface2: 'var(--nx-surface2)',
          surface3: 'var(--nx-surface3)',
          border: 'var(--nx-border)',
          border2: 'var(--nx-border2)',
          border3: 'var(--nx-border3)',
          text: 'var(--nx-text)',
          text2: 'var(--nx-text2)',
          text3: 'var(--nx-text3)',
          accent: 'var(--nx-accent)',
          accent2: 'var(--nx-accent2)',
          green: 'var(--nx-green)',
          red: 'var(--nx-red)',
          amber: 'var(--nx-amber)',
          blue: 'var(--nx-blue)',
          glass: 'var(--nx-glass)',
        },
      },
      borderColor: {
        glass: 'var(--nx-glass-border)',
      },
      backdropBlur: {
        glass: '20px',
        'glass-lg': '24px',
      },
      boxShadow: {
        'nx-sm': 'var(--nx-shadow-sm)',
        'nx-md': 'var(--nx-shadow-md)',
        'nx-lg': 'var(--nx-shadow-lg)',
        'nx-glow': '0 0 20px var(--nx-glow)',
        'nx-glow-lg': '0 0 40px var(--nx-glow)',
      },
      backgroundImage: {
        'nx-gradient': 'var(--nx-gradient)',
        'nx-gradient2': 'var(--nx-gradient2)',
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
      },
      fontFamily: {
        sans: ['var(--nx-font)', 'system-ui', 'sans-serif'],
        mono: ['var(--nx-mono)', 'monospace'],
      },
      transitionTimingFunction: {
        'nx-spring': 'cubic-bezier(0.16, 1, 0.3, 1)',
        'nx-smooth': 'cubic-bezier(0.4, 0, 0.2, 1)',
      },
      animation: {
        'nx-fade-up': 'nx-fade-up 0.4s cubic-bezier(0.16, 1, 0.3, 1) both',
        'nx-fade-in': 'nx-fade-in 0.3s ease both',
        'nx-scale-in': 'nx-scale-in 0.3s cubic-bezier(0.16, 1, 0.3, 1) both',
        'nx-slide-up': 'nx-slide-up 0.4s cubic-bezier(0.16, 1, 0.3, 1) both',
        'nx-shimmer': 'nx-shimmer 1.6s ease-in-out infinite',
        'nx-glow-pulse': 'nx-glow-pulse 2s ease-in-out infinite',
        'nx-float': 'nx-float 3s ease-in-out infinite',
        'nx-blur-in': 'nx-blur-in 0.4s ease both',
      },
      keyframes: {
        'nx-fade-up': {
          from: { opacity: '0', transform: 'translateY(16px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'nx-fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'nx-scale-in': {
          from: { opacity: '0', transform: 'scale(0.95)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        'nx-slide-up': {
          from: { opacity: '0', transform: 'translateY(24px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'nx-shimmer': {
          '0%': { backgroundPosition: '-600px 0' },
          '100%': { backgroundPosition: '600px 0' },
        },
        'nx-glow-pulse': {
          '0%, 100%': { opacity: '0.4' },
          '50%': { opacity: '1' },
        },
        'nx-float': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        'nx-blur-in': {
          from: { opacity: '0', filter: 'blur(4px)' },
          to: { opacity: '1', filter: 'blur(0)' },
        },
      },
    },
  },
  plugins: [],
}
