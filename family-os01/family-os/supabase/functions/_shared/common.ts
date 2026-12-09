// Gemeinsame Helfer für alle Edge Functions
import { createClient, SupabaseClient } from 'npm:@supabase/supabase-js@2.47.10'

export const corsHeaders = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

/**
 * Liest einen Supabase-Schlüssel: zuerst die klassische Variable (anon/service_role),
 * sonst die neuen Schlüssel (SUPABASE_PUBLISHABLE_KEYS / SUPABASE_SECRET_KEYS, JSON-Objekt).
 */
function supabaseKey(legacy: string, modern: string): string {
  const v = Deno.env.get(legacy)
  if (v) return v
  try {
    const keys = JSON.parse(Deno.env.get(modern) ?? '{}')
    const k = keys.default ?? Object.values(keys)[0]
    if (k) return String(k)
  } catch { /* unten */ }
  throw new HttpError(500, `Supabase-Schlüssel fehlt (${legacy} bzw. ${modern}).`)
}

export function adminClient(): SupabaseClient {
  return createClient(Deno.env.get('SUPABASE_URL')!, supabaseKey('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEYS'), {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

/** Client im Namen des Aufrufers – RLS greift wie im Frontend. */
export function userClient(req: Request): SupabaseClient {
  return createClient(Deno.env.get('SUPABASE_URL')!, supabaseKey('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEYS'), {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export interface Caller {
  id: string
  family_id: string
  role: 'host' | 'member'
  member_type: 'adult' | 'child'
}

/** Prüft das JWT und lädt das aktive Profil des Aufrufers. */
export async function getCaller(req: Request): Promise<{ caller: Caller; user: SupabaseClient; admin: SupabaseClient }> {
  const user = userClient(req)
  const admin = adminClient()
  const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '')
  const { data, error } = await admin.auth.getUser(token)
  if (error || !data.user) throw new HttpError(401, 'Bitte melde dich erneut an.')

  const { data: profile } = await admin
    .from('profiles')
    .select('id, family_id, role, member_type, is_active')
    .eq('id', data.user.id)
    .single()
  if (!profile || !profile.is_active) throw new HttpError(403, 'Dein Konto ist deaktiviert.')

  return { caller: profile as Caller, user, admin }
}

export function handle(fn: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
    if (req.method !== 'POST') return json({ error: 'Nur POST ist erlaubt.' }, 405)
    try {
      return await fn(req)
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status)
      console.error(e)
      return json({ error: 'Interner Fehler. Bitte später erneut versuchen.' }, 500)
    }
  }
}
