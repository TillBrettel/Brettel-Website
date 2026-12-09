// Zweigeteilte Login-Fläche: links das Farbmosaik der Familie, rechts das Formular.
const TILES = [
  { c: '#2F5D50', s: 'col-span-2 row-span-2', t: 'Kalender' },
  { c: '#F1C766', s: '', t: '' },
  { c: '#C2577A', s: 'row-span-2', t: 'Aufgaben' },
  { c: '#3F6FB5', s: '', t: '' },
  { c: '#D98E2B', s: 'col-span-2', t: 'Einkauf' },
  { c: '#9BC2B2', s: '', t: '' },
  { c: '#7A5BB0', s: '', t: '' },
  { c: '#3C705E', s: 'col-span-3', t: 'Essensplan' },
  { c: '#E79AB2', s: '', t: '' },
]

export default function AuthShell({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-pine-800 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 grid-cols-2 gap-[3px] rounded-xl bg-white/10 p-[7px]">
            {['#F1C766', '#9BC2B2', '#E79AB2', '#9DB7E2'].map((c) => <span key={c} className="rounded-full" style={{ background: c }} />)}
          </span>
          <span className="font-display text-lg font-semibold">Family OS</span>
        </div>

        <div className="grid h-[22rem] max-w-md grid-cols-4 grid-rows-4 gap-2.5" aria-hidden="true">
          {TILES.map((tile, i) => (
            <div key={i} className={`flex items-end rounded-2xl p-3 ${tile.s}`} style={{ background: tile.c }}>
              {tile.t && <span className="font-display text-sm font-semibold text-white/90">{tile.t}</span>}
            </div>
          ))}
        </div>

        <div className="max-w-md">
          <p className="font-display text-[2.5rem] font-semibold leading-[1.05]">
            Ein Ort für alles, was unsere Familie organisiert.
          </p>
          <p className="mt-4 text-pine-100/80">
            Termine, Aufgaben, Einkauf und Essen – jedes Mitglied mit eigenem Konto und eigener Farbe.
          </p>
        </div>
      </section>

      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-[24rem]">
          <h1 className="text-[2rem] font-semibold leading-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-ink-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </section>
    </div>
  )
}
