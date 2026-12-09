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

/** Hex-Farbe aufhellen (für Flächen in Mitgliederfarbe) */
export function tint(hex, amount = 0.88) {
  const n = parseInt(hex.slice(1), 16)
  const mix = (c) => Math.round(c + (255 - c) * amount)
  const r = mix(n >> 16), g = mix((n >> 8) & 255), b = mix(n & 255)
  return `rgb(${r}, ${g}, ${b})`
}

export const MEMBER_COLORS = ['#2F5D50', '#3F6FB5', '#C2577A', '#D98E2B', '#7A5BB0', '#2E8C9A', '#B5533F', '#5F7F2E']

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
