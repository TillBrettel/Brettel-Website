import { useState } from 'react'
import { Copy, KeyRound, MailPlus, Trash2, UserPlus, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useMembers } from '../../context/MembersContext'
import { useToast } from '../../context/ToastContext'
import { useRealtimeQuery } from '../../hooks/useRealtimeQuery'
import { invokeFunction, supabase } from '../../lib/supabase'
import { fmt, MEMBER_COLORS } from '../../lib/utils'
import {
  Avatar, Badge, Button, ConfirmModal, EmptyState, Field, IconButton, Input, Modal, Segmented, Select, Toggle,
} from '../../components/ui'

const EMPTY = { display_name: '', email: '', password: '', member_type: 'adult', role: 'member', color: MEMBER_COLORS[1] }

export default function MembersTab() {
  const { profile, family, refreshProfile } = useAuth()
  const { members, reload } = useMembers()
  const toast = useToast()
  const [modal, setModal] = useState(null) // 'account' | 'invite'
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [pwFor, setPwFor] = useState(null)
  const [newPw, setNewPw] = useState('')
  const [deleteFor, setDeleteFor] = useState(null)
  const [familyName, setFamilyName] = useState(family?.name ?? '')

  const invites = useRealtimeQuery(
    () => supabase.from('invitations').select('*').is('accepted_at', null).order('created_at', { ascending: false }),
    { tables: [], deps: [] },
  )

  async function updateMember(id, patch, msg) {
    const { error } = await supabase.from('profiles').update(patch).eq('id', id)
    if (error) return toast.error(error)
    toast.success(msg)
    reload()
    if (id === profile.id) refreshProfile()
  }

  async function saveFamilyName(e) {
    e.preventDefault()
    if (!familyName.trim()) return
    const { error } = await supabase.from('families').update({ name: familyName.trim() }).eq('id', profile.family_id)
    if (error) return toast.error(error)
    toast.success('Familienname gespeichert')
    refreshProfile()
  }

  async function submitAccount(e) {
    e.preventDefault()
    setBusy(true)
    try {
      if (modal === 'account') {
        await invokeFunction('admin-users', { action: 'create', ...form })
        toast.success(`Konto für ${form.display_name} angelegt`)
        reload()
      } else {
        const { data, error } = await supabase.from('invitations').insert({
          family_id: profile.family_id, email: form.email.trim().toLowerCase(), display_name: form.display_name.trim(),
          member_type: form.member_type, role: form.role, color: form.color, created_by: profile.id,
        }).select().single()
        if (error) throw error
        toast.success(`Einladung erstellt – Code ${data.code}`)
        invites.reload()
      }
      setModal(null)
      setForm(EMPTY)
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
    }
  }

  async function setPassword(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await invokeFunction('admin-users', { action: 'set_password', profile_id: pwFor.id, password: newPw })
      toast.success(`Neues Passwort für ${pwFor.display_name} gesetzt`)
      setPwFor(null)
      setNewPw('')
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
    }
  }

  async function deleteAccount() {
    setBusy(true)
    try {
      await invokeFunction('admin-users', { action: 'delete', profile_id: deleteFor.id })
      toast.success(`${deleteFor.display_name} wurde entfernt`)
      setDeleteFor(null)
      reload()
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
    }
  }

  async function revokeInvite(id) {
    const { error } = await supabase.from('invitations').delete().eq('id', id)
    if (error) return toast.error(error)
    invites.reload()
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={saveFamilyName} className="panel flex flex-col gap-3 p-5 sm:flex-row sm:items-end">
        <Input label="Name der Familie" value={familyName} onChange={(e) => setFamilyName(e.target.value)} className="flex-1" />
        <Button type="submit" variant="secondary">Speichern</Button>
      </form>

      <section className="panel">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 className="text-lg font-semibold">Mitglieder</h2>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" icon={MailPlus} onClick={() => { setForm(EMPTY); setModal('invite') }}>Einladen</Button>
            <Button size="sm" icon={UserPlus} onClick={() => { setForm(EMPTY); setModal('account') }}>Konto anlegen</Button>
          </div>
        </div>
        <ul className="divide-y divide-line">
          {members.map((m) => (
            <li key={m.id} className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar member={m} size={38} />
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-medium">
                    {m.display_name}
                    {m.id === profile.id && <Badge tone="outline">Du</Badge>}
                    {!m.is_active && <Badge tone="danger">Deaktiviert</Badge>}
                  </p>
                  <p className="truncate text-sm text-ink-muted">{m.email}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select className="field-base h-9 w-auto py-0 text-sm" aria-label={`Rolle von ${m.display_name}`} value={m.role}
                  onChange={(e) => updateMember(m.id, { role: e.target.value }, `${m.display_name} ist jetzt ${e.target.value === 'host' ? 'Host' : 'Mitglied'}`)}>
                  <option value="member">Mitglied</option>
                  <option value="host">Host</option>
                </select>
                <select className="field-base h-9 w-auto py-0 text-sm" aria-label={`Typ von ${m.display_name}`} value={m.member_type}
                  onChange={(e) => updateMember(m.id, { member_type: e.target.value }, 'Mitgliedstyp geändert')}>
                  <option value="adult">Erwachsen</option>
                  <option value="child">Kind</option>
                </select>
                {m.id !== profile.id && (<>
                  <Toggle size="sm" checked={m.is_active} label={`${m.display_name} aktiv`}
                    onChange={(v) => updateMember(m.id, { is_active: v }, v ? 'Konto aktiviert' : 'Konto deaktiviert – Anmeldung bleibt möglich, Zugriff auf Daten nicht')} />
                  <IconButton icon={KeyRound} label="Passwort setzen" size="sm" onClick={() => setPwFor(m)} />
                  <IconButton icon={Trash2} label="Konto löschen" size="sm" onClick={() => setDeleteFor(m)} className="hover:text-danger-500" />
                </>)}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2 className="border-b border-line px-5 py-4 text-lg font-semibold">Offene Einladungen</h2>
        {(invites.data ?? []).length === 0 ? (
          <EmptyState className="py-8" title="Keine offenen Einladungen" text="Mit einer Einladung registriert sich die Person selbst – mit Code und ihrer E-Mail-Adresse." />
        ) : (
          <ul className="divide-y divide-line">
            {invites.data.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="h-3 w-3 rounded-full" style={{ background: i.color }} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{i.display_name} <span className="font-normal text-ink-muted">· {i.email}</span></p>
                  <p className="text-xs text-ink-muted">gültig bis {fmt(i.expires_at, 'd. MMM yyyy')}</p>
                </div>
                <button onClick={() => { navigator.clipboard?.writeText(i.code); toast.success('Code kopiert') }}
                  className="inline-flex items-center gap-2 rounded-lg bg-canvas px-3 py-1.5 font-mono text-sm tracking-wider hover:bg-line">
                  {i.code} <Copy className="h-3.5 w-3.5 text-ink-muted" />
                </button>
                <IconButton icon={X} label="Einladung zurückziehen" size="sm" onClick={() => revokeInvite(i.id)} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal
        open={Boolean(modal)}
        onClose={() => setModal(null)}
        title={modal === 'account' ? 'Konto anlegen' : 'Mitglied einladen'}
        description={modal === 'account'
          ? 'Du vergibst ein Startpasswort. Das Mitglied kann es später im Profil ändern.'
          : 'Die Person registriert sich selbst unter „Einladung annehmen“ mit dem Code.'}
        footer={<>
          <Button variant="ghost" onClick={() => setModal(null)}>Abbrechen</Button>
          <Button type="submit" form="member-form" loading={busy}>{modal === 'account' ? 'Konto anlegen' : 'Einladung erstellen'}</Button>
        </>}
      >
        <form id="member-form" onSubmit={submitAccount} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Name" value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} required />
            <Input label="E-Mail" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
          {modal === 'account' && (
            <Input label="Startpasswort" type="text" autoComplete="off" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} hint="Mindestens 8 Zeichen." />
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Typ">
              <Segmented value={form.member_type} onChange={(v) => setForm({ ...form, member_type: v })}
                options={[{ value: 'adult', label: 'Erwachsen' }, { value: 'child', label: 'Kind' }]} />
            </Field>
            <Select label="Rolle" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="member">Mitglied</option>
              <option value="host">Host (volle Verwaltung)</option>
            </Select>
          </div>
          <Field label="Farbe">
            <div className="flex flex-wrap gap-2">
              {MEMBER_COLORS.map((c) => (
                <button key={c} type="button" onClick={() => setForm({ ...form, color: c })} aria-label={`Farbe ${c}`} aria-pressed={form.color === c}
                  className={`h-8 w-8 rounded-full ${form.color === c ? 'ring-2 ring-offset-2' : ''}`} style={{ background: c, '--tw-ring-color': c }} />
              ))}
            </div>
          </Field>
        </form>
      </Modal>

      <Modal open={Boolean(pwFor)} onClose={() => setPwFor(null)} title={`Passwort für ${pwFor?.display_name}`} size="sm"
        footer={<><Button variant="ghost" onClick={() => setPwFor(null)}>Abbrechen</Button><Button type="submit" form="pw-form" loading={busy}>Setzen</Button></>}>
        <form id="pw-form" onSubmit={setPassword}>
          <Input label="Neues Passwort" type="text" autoComplete="off" value={newPw} onChange={(e) => setNewPw(e.target.value)} hint="Mindestens 8 Zeichen." />
        </form>
      </Modal>

      <ConfirmModal open={Boolean(deleteFor)} onClose={() => setDeleteFor(null)} onConfirm={deleteAccount} loading={busy}
        title={`${deleteFor?.display_name} entfernen?`} confirmLabel="Konto löschen"
        text="Das Konto und alle Einträge dieser Person (Termine, Aufgaben, Uploads) werden gelöscht. Zum vorübergehenden Sperren nutze stattdessen den Schalter." />
    </div>
  )
}
