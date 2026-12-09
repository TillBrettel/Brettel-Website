/** @type {import('tailwindcss').Config} */
// Dunkles Premium-Design: warmes Schwarz, Gold als einziger Akzent,
// Serifenschrift für Titel. Die Token-Namen bleiben gleich, damit alle
// Komponenten das Design automatisch übernehmen.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        night: '#0C0B09',                       // tiefster Grund (Text auf Gold)
        canvas: '#11100E',                      // Seitenhintergrund
        surface: '#1B1916',                     // Karten, Eingabefelder, Dialoge
        ink: {
          DEFAULT: '#EFE7D6',                   // Elfenbein
          soft: '#D2C8B4',
          muted: '#9C9483',
          faint: '#6E685C',
        },
        line: { DEFAULT: 'rgba(201, 167, 94, 0.16)', strong: 'rgba(201, 167, 94, 0.34)' },
        // „pine“ ist die Akzentskala – jetzt Gold. 50–200 = dunkle Goldtöne für Flächen.
        pine: {
          50: '#211D15', 100: '#2B2518', 200: '#463B22', 300: '#77643A', 400: '#A68A50',
          500: '#C9A75E', 600: '#D3B36D', 700: '#E0C68C', 800: '#ECD9AC', 900: '#F6EACB',
        },
        honey: { 100: '#2A2316', 300: '#E6C477', 500: '#D9A642', 700: '#E9CC86' },
        danger: { 50: '#2B1714', 500: '#E07C6E', 700: '#F2A398' },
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
        lift: '0 1px 0 rgba(255,236,190,.05) inset, 0 18px 40px -24px rgba(0,0,0,.9)',
        pop: '0 1px 0 rgba(255,236,190,.08) inset, 0 30px 80px -20px rgba(0,0,0,.85)',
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
