import clsx from 'clsx'
import { format, isToday, isTomorrow, isYesterday, parseISO } from 'date-fns'
import { de } from 'date-fns/locale'

export const cn = (...args) => clsx(...args)

export const fmt = (date, pattern) => format(typeof date === 'string' ? parseISO(date) : date, pattern, { locale: de })

export function relativeDay(date) {
  const d = typeof date === 'string' ? parseISO(date) : date
  if (isToday(d)) return 'Heute'
  if (isTomorrow(d)) return 'Morgen'
  if (isYesterday(d)) return 'Gestern'
  return fmt(d, 'EEE, d. MMM')
}

export const toISODate = (d) => format(d, 'yyyy-MM-dd')

export function greeting(date = new Date()) {
  const h = date.getHours()
  if (h < 5) return 'Gute Nacht'
  if (h < 11) return 'Guten Morgen'
  if (h < 17) return 'Hallo'
  if (h < 22) return 'Guten Abend'
  return 'Gute Nacht'
}

export const initials = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?'

/**
 * Mitgliederfarbe als dezente Fläche. Wird per CSS color-mix mit der
 * aktuellen Kartenfarbe gemischt – passt sich so automatisch an Hell/Dunkel an.
 */
export function tint(hex, amount = 0.88) {
  const pct = Math.round(Math.max(0.12, (1 - amount) * 1.4) * 100)
  return `color-mix(in srgb, ${hex} ${pct}%, rgb(var(--c-surface)))`
}

/** Mitgliederfarbe als Textfarbe – im hellen Modus abgedunkelt, damit sie lesbar bleibt */
export const memberInk = (hex) => `color-mix(in srgb, ${hex} var(--member-strength), rgb(var(--c-ink)))`

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16)
  const ch = (c) => Math.max(0, Math.min(255, Math.round(f > 0 ? c + (255 - c) * f : c * (1 + f))))
  return `rgb(${ch(n >> 16)}, ${ch((n >> 8) & 255)}, ${ch(n & 255)})`
}

/** Metallische Münze in Mitgliederfarbe (Avatare) */
export const coin = (hex) =>
  `radial-gradient(circle at 32% 26%, ${shade(hex, 0.55)} 0%, ${hex} 45%, ${shade(hex, -0.45)} 100%)`

// Metallische Töne: Gold, Silber, Bronze, Graphit, Rosé, Salbei, Stahlblau, Flieder
export const MEMBER_COLORS = ['#C9A75E', '#B9BEC6', '#B47C56', '#7E8187', '#C48F8F', '#8FAE95', '#88A3C4', '#A88FB8']

// Frühere Farbpalette (helles Design) → passender Metallton. So brauchen
// bestehende Profile und Datenbank-Standardwerte keine Änderung.
const LEGACY = ['#2F5D50', '#3F6FB5', '#C2577A', '#D98E2B', '#7A5BB0', '#2E8C9A', '#B5533F', '#5F7F2E']
const EXTRA = { '#5B7DB1': '#88A3C4' }
export function memberColor(hex) {
  if (!hex) return MEMBER_COLORS[0]
  const up = hex.toUpperCase()
  const i = LEGACY.indexOf(up)
  return i >= 0 ? MEMBER_COLORS[i] : EXTRA[up] ?? hex
}

/** Deutsch formatierte Mengen: 1.5 -> „1,5“ */
export const formatQty = (q) =>
  q == null ? '' : Number(q).toLocaleString('de-DE', { maximumFractionDigits: 2 })

/** „2 kg Mehl“ / „Mehl 500 g“ / „6 Eier“ in Teile zerlegen */
export function parseItemInput(text) {
  const t = text.trim()
  const units = '(kg|g|l|ml|stück|stk|pck|packung|dose|dosen|bund|flasche|flaschen|becher|glas)'
  let m = t.match(new RegExp(`^(\\d+(?:[.,]\\d+)?)\\s*${units}?\\.?\\s+(.+)$`, 'i'))
  if (m) return { quantity: Number(m[1].replace(',', '.')), unit: m[2] ?? null, name: m[3] }
  m = t.match(new RegExp(`^(.+?)\\s+(\\d+(?:[.,]\\d+)?)\\s*${units}?$`, 'i'))
  if (m) return { quantity: Number(m[2].replace(',', '.')), unit: m[3] ?? null, name: m[1] }
  return { quantity: null, unit: null, name: t }
}
