import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isConfigured = Boolean(url && anonKey && !anonKey.startsWith('dein-'))

// Nur der öffentliche anon-Key landet im Frontend. Alle Rechte werden per RLS
// in der Datenbank erzwungen; geheime Schlüssel liegen in Edge Functions.
export const supabase = isConfigured
  ? createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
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
