/** @type {import('tailwindcss').Config} */
// Dunkles Premium-Design: warmes Schwarz, Gold als einziger Akzent,
// Serifenschrift für Titel. Die Token-Namen bleiben gleich, damit alle
// Komponenten das Design automatisch übernehmen.
const v = (name) => `rgb(var(--c-${name}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      // Alle Farben kommen aus CSS-Variablen (src/index.css): dunkel = Standard,
      // [data-theme="light"] = helle Variante. So beherrscht jede Komponente beide.
      colors: {
        night: v('night'),      // Text auf Gold, dunkle Bildflächen (in beiden Modi dunkel)
        canvas: v('canvas'),
        surface: v('surface'),
        well: v('well'),        // Eingabefelder, Seitenleiste
        veil: v('veil'),        // feine Überlagerung (weiß im dunklen, schwarz im hellen Modus)
        ink: { DEFAULT: v('ink'), soft: v('ink-soft'), muted: v('ink-muted'), faint: v('ink-faint') },
        line: { DEFAULT: 'var(--line)', strong: 'var(--line-strong)' },
        pine: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map((k) => [k, v(`gold-${k}`)])),
        honey: { 100: v('honey-100'), 300: v('honey-300'), 500: v('honey-500'), 700: v('honey-700') },
        danger: { 50: v('danger-50'), 500: v('danger-500'), 700: v('danger-700') },
      },
      fontFamily: {
        display: ['"Cormorant Garamond"', 'ui-serif', 'Georgia', 'serif'],
        sans: ['"Instrument Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      borderRadius: { xl: '0.875rem', '2xl': '1.125rem', '3xl': '1.625rem' },
      boxShadow: {
        lift: 'var(--shadow-lift)',
        pop: 'var(--shadow-pop)',
        gold: '0 10px 30px -12px rgba(201,167,94,.55)',
      },
      keyframes: {
        'fade-in': { from: { opacity: 0 }, to: { opacity: 1 } },
        rise: { from: { opacity: 0, transform: 'translateY(6px) scale(.99)' }, to: { opacity: 1, transform: 'none' } },
        'slide-in': { from: { transform: 'translateX(-100%)' }, to: { transform: 'none' } },
        check: { '0%': { transform: 'scale(.6)' }, '60%': { transform: 'scale(1.15)' }, '100%': { transform: 'scale(1)' } },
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
