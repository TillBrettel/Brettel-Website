// WebUntis-Integration (JSON-RPC). Zugangsdaten werden AES-GCM-verschlüsselt
// in public.untis_connections gespeichert und nur hier entschlüsselt.
//
// Aktionen:
//   connect     { profile_id, server, school, username, password }
//   disconnect  { profile_id }
//   timetable   { profile_id, start: 'YYYY-MM-DD', end: 'YYYY-MM-DD' }
//
// Secret: UNTIS_ENCRYPTION_KEY (Base64, 32 Byte) – `openssl rand -base64 32`
import { getCaller, handle, HttpError, json } from '../_shared/common.ts'

// ---------- Verschlüsselung ----------
async function key() {
  const raw = Deno.env.get('UNTIS_ENCRYPTION_KEY')
  if (!raw) throw new HttpError(500, 'UNTIS_ENCRYPTION_KEY ist nicht gesetzt.')
  const bytes = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0))
  if (bytes.length !== 32) throw new HttpError(500, 'UNTIS_ENCRYPTION_KEY muss 32 Byte lang sein.')
  return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt'])
}
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b))
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

async function encrypt(text: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(), new TextEncoder().encode(text)))
  return `${b64(iv)}.${b64(ct)}`
}
async function decrypt(payload: string) {
  const [iv, ct] = payload.split('.')
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await key(), unb64(ct))
  return new TextDecoder().decode(pt)
}

// ---------- WebUntis JSON-RPC ----------
function normalizeServer(server: string) {
  const s = server.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '')
  if (!/^[a-z0-9.-]+\.(webuntis\.com|untis\.at|[a-z]{2,})$/i.test(s)) throw new HttpError(400, 'Der Untis-Server ist ungültig, z. B. „nessa.webuntis.com“.')
  return s
}

class Untis {
  private session = ''
  constructor(private server: string, private school: string) {}

  private async rpc(method: string, params: unknown = {}) {
    const url = `https://${this.server}/WebUntis/jsonrpc.do?school=${encodeURIComponent(this.school)}`
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.session ? { Cookie: `JSESSIONID=${this.session}; schoolname="_${btoa(this.school)}"` } : {}),
      },
      body: JSON.stringify({ id: crypto.randomUUID(), method, params, jsonrpc: '2.0' }),
    })
    if (!res.ok) throw new HttpError(502, `WebUntis antwortet nicht (HTTP ${res.status}).`)
    const data = await res.json()
    if (data.error) {
      const code = data.error.code
      if (code === -8504) throw new HttpError(400, 'WebUntis: Benutzername oder Passwort ist falsch.')
      if (code === -8500) throw new HttpError(400, 'WebUntis: Die Schule wurde nicht gefunden.')
      throw new HttpError(502, `WebUntis-Fehler: ${data.error.message}`)
    }
    return data.result
  }

  async login(user: string, password: string) {
    const r = await this.rpc('authenticate', { user, password, client: 'FamilyOS' })
    this.session = r.sessionId
    return { personId: r.personId as number, personType: r.personType as number, klasseId: r.klasseId as number }
  }

  async timetable(id: number, type: number, start: string, end: string) {
    return await this.rpc('getTimetable', {
      options: {
        element: { id, type },
        startDate: Number(start.replaceAll('-', '')),
        endDate: Number(end.replaceAll('-', '')),
        showInfo: true, showSubstText: true, showLsText: true,
        klasseFields: ['id', 'name', 'longname'],
        roomFields: ['id', 'name', 'longname'],
        subjectFields: ['id', 'name', 'longname'],
        teacherFields: ['id', 'name', 'longname'],
      },
    })
  }

  async logout() {
    try { await this.rpc('logout') } catch { /* egal */ }
  }
}

const toTime = (n: number) => `${String(Math.floor(n / 100)).padStart(2, '0')}:${String(n % 100).padStart(2, '0')}`
const toDate = (n: number) => `${String(n).slice(0, 4)}-${String(n).slice(4, 6)}-${String(n).slice(6, 8)}`
const ISO = /^\d{4}-\d{2}-\d{2}$/

// ---------- Handler ----------
Deno.serve(handle(async (req) => {
  const { caller, user, admin } = await getCaller(req)
  const body = await req.json().catch(() => ({}))
  const profileId = String(body.profile_id ?? caller.id)

  // Modulzugriff + Familienzugehörigkeit über die gleichen SQL-Regeln wie im Frontend prüfen
  const { data: status, error: stErr } = await user.rpc('untis_connection_status', { p_profile: profileId })
  if (stErr || !status?.length) throw new HttpError(403, 'Kein Zugriff auf diesen Stundenplan.')
  const st = status[0]

  if (body.action === 'connect') {
    if (!st.can_manage) throw new HttpError(403, 'Du darfst Untis nur für dich oder deine Kinder verbinden.')
    const server = normalizeServer(String(body.server ?? ''))
    const school = String(body.school ?? '').trim()
    const username = String(body.username ?? '').trim()
    const password = String(body.password ?? '')
    if (!school || !username || !password) throw new HttpError(400, 'Bitte fülle alle Felder aus.')

    const untis = new Untis(server, school)
    const me = await untis.login(username, password)
    await untis.logout()

    const personId = me.personId || me.klasseId
    const personType = me.personId ? me.personType : 1
    const { error } = await admin.from('untis_connections').upsert({
      profile_id: profileId, family_id: caller.family_id, server, school, username,
      password_enc: await encrypt(password), person_id: personId, person_type: personType,
      connected_by: caller.id,
    })
    if (error) throw new HttpError(500, 'Verbindung konnte nicht gespeichert werden.')
    return json({ ok: true })
  }

  if (body.action === 'disconnect') {
    if (!st.can_manage) throw new HttpError(403, 'Du darfst diese Verbindung nicht trennen.')
    await admin.from('untis_connections').delete().eq('profile_id', profileId)
    return json({ ok: true })
  }

  if (body.action === 'timetable') {
    if (!ISO.test(body.start) || !ISO.test(body.end)) throw new HttpError(400, 'Ungültiger Zeitraum.')
    const { data: conn } = await admin.from('untis_connections').select('*').eq('profile_id', profileId).single()
    if (!conn) throw new HttpError(404, 'Für dieses Profil ist kein Untis-Konto verbunden.')

    const untis = new Untis(conn.server, conn.school)
    try {
      await untis.login(conn.username, await decrypt(conn.password_enc))
      const raw = await untis.timetable(conn.person_id, conn.person_type, body.start, body.end)
      const lessons = (raw as any[]).map((l) => ({
        id: l.id,
        date: toDate(l.date),
        start: toTime(l.startTime),
        end: toTime(l.endTime),
        subject: l.su?.[0]?.name ?? l.lstext ?? '',
        subjectLong: l.su?.[0]?.longname ?? '',
        room: l.ro?.map((r: any) => r.name).join(', ') ?? '',
        teacher: l.te?.map((t: any) => t.name).join(', ') ?? '',
        status: l.code === 'cancelled' ? 'cancelled' : l.code === 'irregular' ? 'changed' : 'normal',
        info: [l.substText, l.info, l.lstext].filter(Boolean).join(' · '),
      })).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
      await admin.from('untis_connections').update({ last_sync_at: new Date().toISOString() }).eq('profile_id', profileId)
      return json({ lessons })
    } finally {
      await untis.logout()
    }
  }

  throw new HttpError(400, 'Unbekannte Aktion.')
}))
