import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { cn } from '../../lib/utils'

const KEY = 'fos-theme'

export function getTheme() {
  try { return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark' } catch { return 'dark' }
}

/** Setzt das Farbschema auf <html> und merkt es sich im Browser */
export function applyTheme(theme) {
  const root = document.documentElement
  if (theme === 'light') root.dataset.theme = 'light'
  else delete root.dataset.theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#F6F2EA' : '#11100E')
  try { localStorage.setItem(KEY, theme) } catch { /* privat-Modus */ }
}

/**
 * Umschalter Hell/Dunkel.
 * variant="pill": Schalter mit Sonne und Mond (Anmeldung, Seitenleiste)
 * variant="icon": kompaktes Symbol (mobile Kopfzeile)
 */
export default function ThemeToggle({ variant = 'pill', className }) {
  const [theme, setTheme] = useState(getTheme)

  useEffect(() => {
    // Mehrere Umschalter (z. B. Seitenleiste + Kopfzeile) synchron halten
    const sync = () => setTheme(getTheme())
    window.addEventListener('fos-theme', sync)
    return () => window.removeEventListener('fos-theme', sync)
  }, [])

  function toggle() {
    const next = theme === 'light' ? 'dark' : 'light'
    applyTheme(next)
    setTheme(next)
    window.dispatchEvent(new Event('fos-theme'))
  }

  const light = theme === 'light'
  const label = light ? 'Dunkles Design einschalten' : 'Helles Design einschalten'

  if (variant === 'icon') {
    return (
      <button type="button" onClick={toggle} aria-label={label} title={label}
        className={cn('flex h-10 w-10 items-center justify-center rounded-xl text-ink-muted hover:bg-veil/[0.06] hover:text-pine-500', className)}>
        {light ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
      </button>
    )
  }

  return (
    <button type="button" role="switch" aria-checked={light} aria-label={label} title={label} onClick={toggle}
      className={cn('relative inline-flex h-9 w-[4.5rem] shrink-0 items-center rounded-full border border-line-strong bg-well/40 p-1 transition-colors', className)}>
      <span className={cn('btn-gold absolute top-1 flex h-7 w-7 items-center justify-center rounded-full transition-transform duration-300', light ? 'translate-x-[2.25rem]' : 'translate-x-0')}>
        {light ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </span>
      <Moon className={cn('ml-1.5 h-3.5 w-3.5', light ? 'text-ink-faint' : 'opacity-0')} />
      <Sun className={cn('ml-auto mr-1.5 h-3.5 w-3.5', light ? 'opacity-0' : 'text-ink-faint')} />
    </button>
  )
}
