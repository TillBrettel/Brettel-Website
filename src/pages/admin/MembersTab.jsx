import { useState } from 'react'
import { KeyRound, Pencil, Trash2, UserPlus } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useMembers } from '../../context/MembersContext'
import { useToast } from '../../context/ToastContext'
import { invokeFunction, supabase } from '../../lib/supabase'
import { MEMBER_COLORS } from '../../lib/utils'
import {
  Avatar, Badge, Button, ConfirmModal, Field, IconButton, Input, Modal, Segmented, Select, Toggle,
} from '../../components/ui'

const EMPTY = { display_name: '', email: '', password: '', member_type: 'adult', role: 'member', color: MEMBER_COLORS[1] }

export default function MembersTab() {
  const { profile, family, refreshProfile } = useAuth()
  const { members, reload } = useMembers()
  const toast = useToast()
  const [modal, setModal] = useState(null) // 'account'
  const [nameFor, setNameFor] = useState(null)
  const [newName, setNewName] = useState('')
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [pwFor, setPwFor] = useState(null)
  const [newPw, setNewPw] = useState('')
  const [deleteFor, setDeleteFor] = useState(null)
  const [familyName, setFamilyName] = useState(family?.name ?? '')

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
      await invokeFunction('admin-users', { action: 'create', ...form })
      toast.success(`Konto für ${form.display_name} angelegt`)
      reload()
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

  async function saveName(e) {
    e.preventDefault()
    if (!newName.trim()) return toast.error('Bitte gib einen Namen ein.')
    await updateMember(nameFor.id, { display_name: newName.trim() }, 'Name geändert')
    setNameFor(null)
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
                <IconButton icon={Pencil} label="Namen ändern" size="sm" onClick={() => { setNameFor(m); setNewName(m.display_name) }} />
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

      <p className="px-1 text-sm text-ink-muted">
        Neue Mitglieder legst du hier über „Konto anlegen“ an oder im Supabase-Dashboard unter Authentication → Users.
        Im Dashboard angelegte Konten erscheinen automatisch als erwachsenes Mitglied – Rolle, Typ und Namen passt du hier an.
      </p>

      <Modal
        open={Boolean(modal)}
        onClose={() => setModal(null)}
        title="Konto anlegen"
        description="Du vergibst ein Startpasswort. Das Mitglied kann es später im Profil ändern."
        footer={<>
          <Button variant="ghost" onClick={() => setModal(null)}>Abbrechen</Button>
          <Button type="submit" form="member-form" loading={busy}>Konto anlegen</Button>
        </>}
      >
        <form id="member-form" onSubmit={submitAccount} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Name" value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} required />
            <Input label="E-Mail" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
          <Input label="Startpasswort" type="text" autoComplete="off" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} hint="Mindestens 8 Zeichen." />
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

      <Modal open={Boolean(nameFor)} onClose={() => setNameFor(null)} title="Namen ändern" size="sm"
        footer={<><Button variant="ghost" onClick={() => setNameFor(null)}>Abbrechen</Button><Button type="submit" form="name-form">Speichern</Button></>}>
        <form id="name-form" onSubmit={saveName}>
          <Input label="Name" value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={60} />
        </form>
      </Modal>

      <ConfirmModal open={Boolean(deleteFor)} onClose={() => setDeleteFor(null)} onConfirm={deleteAccount} loading={busy}
        title={`${deleteFor?.display_name} entfernen?`} confirmLabel="Konto löschen"
        text="Das Konto und alle Einträge dieser Person (Termine, Aufgaben, Uploads) werden gelöscht. Zum vorübergehenden Sperren nutze stattdessen den Schalter." />
    </div>
  )
}
