import { CalendarDays, CircleCheck, ShoppingCart, User, Users, UtensilsCrossed } from 'lucide-react'
import Crest from '../../components/brand/Crest'
import ThemeToggle from '../../components/brand/ThemeToggle'
import { FAMILY_NAME, TAGLINE } from '../../lib/brand'
import { coin } from '../../lib/utils'

// Vorschau-Karten auf der linken Seite (rein dekorativ)
function PreviewCard({ title, icon: Icon, children }) {
  return (
    <div className="panel p-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="font-semibold">{title}</p>
        <Icon className="h-[18px] w-[18px] text-pine-500" strokeWidth={1.6} />
      </div>
      <div className="text-sm leading-6 text-ink-soft">{children}</div>
    </div>
  )
}

const COINS = [
  { c: '#C9A75E', icon: User },
  { c: '#B9BEC6', icon: Users },
  { c: '#B47C56', icon: User },
  { c: '#4A4B4F', icon: User },
]

export default function AuthShell({ children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
      {/* Linke Seite: Marke und Vorschau */}
      <section className="hidden flex-col justify-between px-14 py-12 lg:flex xl:px-20">
        <div className="flex items-center gap-3">
          <Crest size={30} />
          <span className="font-display text-2xl font-semibold text-ink">{FAMILY_NAME}</span>
        </div>

        <div className="max-w-xl py-10">
          <p className="gold-text font-display text-[4.25rem] font-semibold leading-none xl:text-[5rem]">{FAMILY_NAME}</p>
          <p className="mt-4 text-xl text-ink-soft">{TAGLINE}</p>

          <div className="mt-10 flex gap-4" aria-hidden="true">
            {COINS.map(({ c, icon: Icon }, i) => (
              <span key={i} className="flex h-14 w-14 items-center justify-center rounded-full"
                style={{ background: coin(c), boxShadow: 'inset 0 1px 0 rgba(255,255,255,.5), inset 0 -3px 6px rgba(0,0,0,.3), 0 6px 18px rgba(0,0,0,.5)' }}>
                <Icon className="h-6 w-6 text-night/70" strokeWidth={1.6} />
              </span>
            ))}
          </div>

          <div className="mt-14 grid max-w-lg grid-cols-2 gap-4" aria-hidden="true">
            <PreviewCard title="Kalender" icon={CalendarDays}>
              <p className="text-xs text-ink-muted">Heute:</p>
              <p className="text-ink">Familientreffen</p>
              <p className="mt-1 text-xs text-ink-muted">Morgen:</p>
              <p className="text-ink">Wochenendausflug</p>
            </PreviewCard>
            <PreviewCard title="Aufgaben" icon={CircleCheck}>
              <p>Getränke holen ✓</p>
              <p>Müll rausbringen ✓</p>
              <p>Blumen gießen</p>
            </PreviewCard>
            <PreviewCard title="Einkauf" icon={ShoppingCart}>
              <p>Milch &amp; Brot</p>
              <p>Obst &amp; Gemüse</p>
              <p>Nudeln</p>
            </PreviewCard>
            <PreviewCard title="Essensplan" icon={UtensilsCrossed}>
              <p className="text-xs text-ink-muted">Heute:</p>
              <p className="text-ink">Pasta</p>
              <p className="mt-1 text-xs text-ink-muted">Morgen:</p>
              <p className="text-ink">Gemüsepfanne</p>
            </PreviewCard>
          </div>
        </div>

        <span />
      </section>

      {/* Rechte Seite: Anmeldekarte */}
      <section className="relative flex items-center justify-center px-5 py-16 sm:px-10">
        <div className="absolute right-5 top-5 sm:right-8 sm:top-8"><ThemeToggle /></div>
        <div className="panel w-full max-w-[26rem] rounded-3xl px-7 py-10 sm:px-10">
          <div className="flex flex-col items-center text-center">
            <Crest size={76} />
            <h1 className="gold-text mt-5 text-[2.5rem] leading-none">{FAMILY_NAME}</h1>
          </div>
          {children}
        </div>
      </section>
    </div>
  )
}
