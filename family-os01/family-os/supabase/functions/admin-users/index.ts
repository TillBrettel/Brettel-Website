// Kontoverwaltung für den Host. Nutzt die Service Role serverseitig –
// der Schlüssel verlässt niemals den Server.
//
// Aktionen:
//   create        { email, password, display_name, member_type, role, color }
//   set_password  { profile_id, password }
//   delete        { profile_id }
import { getCaller, handle, HttpError, json } from '../_shared/common.ts'

const COLOR = /^#[0-9A-Fa-f]{6}$/

Deno.serve(handle(async (req) => {
  const { caller, admin } = await getCaller(req)
  if (caller.role !== 'host') throw new HttpError(403, 'Nur der Host kann Konten verwalten.')

  const body = await req.json().catch(() => ({}))
  const action = body.action as string

  async function assertSameFamily(profileId: string) {
    const { data } = await admin.from('profiles').select('id, family_id, role').eq('id', profileId).single()
    if (!data || data.family_id !== caller.family_id) throw new HttpError(404, 'Mitglied nicht gefunden.')
    return data
  }

  if (action === 'create') {
    const email = String(body.email ?? '').trim().toLowerCase()
    const password = String(body.password ?? '')
    const display_name = String(body.display_name ?? '').trim()
    const member_type = body.member_type === 'child' ? 'child' : 'adult'
    const role = body.role === 'host' ? 'host' : 'member'
    const color = COLOR.test(body.color ?? '') ? body.color : '#5B7DB1'

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, 'Bitte gib eine gültige E-Mail-Adresse ein.')
    if (password.length < 8) throw new HttpError(400, 'Das Passwort braucht mindestens 8 Zeichen.')
    if (!display_name) throw new HttpError(400, 'Bitte gib einen Namen ein.')

    // Einladung anlegen – der Datenbank-Trigger ordnet das Konto darüber der Familie zu.
    const { data: invite, error: invErr } = await admin
      .from('invitations')
      .insert({ family_id: caller.family_id, email, display_name, member_type, role, color, created_by: caller.id })
      .select('code')
      .single()
    if (invErr) throw new HttpError(400, 'Einladung konnte nicht angelegt werden.')

    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name, invite_code: invite.code },
    })
    if (error) {
      await admin.from('invitations').delete().eq('code', invite.code)
      const msg = /already/i.test(error.message)
        ? 'Für diese E-Mail-Adresse gibt es bereits ein Konto.'
        : 'Konto konnte nicht angelegt werden.'
      throw new HttpError(400, msg)
    }
    return json({ id: data.user?.id })
  }

  if (action === 'set_password') {
    const password = String(body.password ?? '')
    if (password.length < 8) throw new HttpError(400, 'Das Passwort braucht mindestens 8 Zeichen.')
    await assertSameFamily(body.profile_id)
    const { error } = await admin.auth.admin.updateUserById(body.profile_id, { password })
    if (error) throw new HttpError(400, 'Passwort konnte nicht gesetzt werden.')
    return json({ ok: true })
  }

  if (action === 'delete') {
    if (body.profile_id === caller.id) throw new HttpError(400, 'Du kannst dein eigenes Konto hier nicht löschen.')
    await assertSameFamily(body.profile_id)
    // Dateien des Avatars entfernen; Profil + Daten folgen per ON DELETE CASCADE.
    const { data: files } = await admin.storage.from('avatars').list(`${caller.family_id}/${body.profile_id}`)
    if (files?.length) {
      await admin.storage.from('avatars').remove(files.map((f) => `${caller.family_id}/${body.profile_id}/${f.name}`))
    }
    const { error } = await admin.auth.admin.deleteUser(body.profile_id)
    if (error) throw new HttpError(400, 'Konto konnte nicht gelöscht werden.')
    return json({ ok: true })
  }

  throw new HttpError(400, 'Unbekannte Aktion.')
}))
