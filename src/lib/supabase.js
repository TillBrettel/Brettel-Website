import { createClient } from '@supabase/supabase-js'

// Nur Protokoll + Host verwenden: Zusätze wie „/rest/v1/“ oder ein
// abschließender Schrägstrich würden sonst zu ungültigen Anfrage-Adressen führen.
function normalizeUrl(raw) {
  try {
    return new URL(raw.trim()).origin
  } catch {
    return raw
  }
}

const url = import.meta.env.VITE_SUPABASE_URL ? normalizeUrl(import.meta.env.VITE_SUPABASE_URL) : undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

// „Angemeldet bleiben“: aus → Sitzung nur im Tab (sessionStorage), endet beim Schließen.
const REMEMBER_KEY = 'fos-remember'
export function setRememberMe(value) {
  try { localStorage.setItem(REMEMBER_KEY, value ? '1' : '0') } catch { /* privat-Modus */ }
}
const rememberMe = () => {
  try { return localStorage.getItem(REMEMBER_KEY) !== '0' } catch { return true }
}
const authStorage = {
  getItem: (k) => { try { return localStorage.getItem(k) ?? sessionStorage.getItem(k) } catch { return null } },
  setItem: (k, v) => {
    try {
      if (rememberMe()) { localStorage.setItem(k, v); sessionStorage.removeItem(k) }
      else { sessionStorage.setItem(k, v); localStorage.removeItem(k) }
    } catch { /* ignorieren */ }
  },
  removeItem: (k) => { try { localStorage.removeItem(k); sessionStorage.removeItem(k) } catch { /* ignorieren */ } },
}

export const isConfigured = Boolean(url && anonKey && !anonKey.startsWith('dein-'))

// Nur der öffentliche anon-Key landet im Frontend. Alle Rechte werden per RLS
// in der Datenbank erzwungen; geheime Schlüssel liegen in Edge Functions.
export const supabase = isConfigured
  ? createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: authStorage },
      realtime: { params: { eventsPerSecond: 10 } },
    })
  : null

/** Ruft eine Edge Function auf und liefert verständliche Fehlermeldungen. */
export async function invokeFunction(name, body) {
  const { data, error } = await supabase.functions.invoke(name, { body })
  if (error) {
    let message = 'Der Server ist gerade nicht erreichbar.'
    try {
      const payload = await error.context?.json?.()
      if (payload?.error) message = payload.error
    } catch { /* Standardmeldung */ }
    throw new Error(message)
  }
  return data
}
