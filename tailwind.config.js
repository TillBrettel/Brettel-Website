/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F2F4F3',      // kühler Nebel – Seitenhintergrund
        surface: '#FFFFFF',
        ink: {
          DEFAULT: '#18211E',   // Tinte mit Grünstich
          soft: '#3D4743',
          muted: '#6A7570',
          faint: '#9AA39F',
        },
        line: { DEFAULT: '#E1E6E3', strong: '#CBD3CF' },
        pine: {
          50: '#EEF4F1', 100: '#D8E6DF', 200: '#B2CDC0', 300: '#86AE9C',
          400: '#5A8D79', 500: '#3C705E', 600: '#2F5D50', 700: '#24493F',
          800: '#1C3931', 900: '#142923',
        },
        honey: { 100: '#FBF0D2', 300: '#F1C766', 500: '#D9A02B', 700: '#8F6511' },
        danger: { 50: '#FCEEEC', 500: '#C8463A', 700: '#9A2F25' },
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['"Instrument Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      borderRadius: { xl: '0.875rem', '2xl': '1.25rem', '3xl': '1.75rem' },
      boxShadow: {
        lift: '0 1px 2px rgba(24,33,30,.04), 0 8px 24px -12px rgba(24,33,30,.18)',
        pop: '0 24px 60px -20px rgba(20,41,35,.35)',
      },
      keyframes: {
        'fade-in': { from: { opacity: 0 }, to: { opacity: 1 } },
        'rise': { from: { opacity: 0, transform: 'translateY(6px) scale(.99)' }, to: { opacity: 1, transform: 'none' } },
        'slide-in': { from: { transform: 'translateX(-100%)' }, to: { transform: 'none' } },
        'check': { '0%': { transform: 'scale(.6)' }, '60%': { transform: 'scale(1.15)' }, '100%': { transform: 'scale(1)' } },
      },
      animation: {
        'fade-in': 'fade-in .18s ease-out',
        rise: 'rise .22s cubic-bezier(.2,.8,.2,1)',
        'slide-in': 'slide-in .24s cubic-bezier(.2,.8,.2,1)',
        check: 'check .25s ease-out',
      },
    },
  },
  plugins: [],
}
