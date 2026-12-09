import { useEffect, useRef, useState } from 'react'
import { Camera, KeyRound } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useMembers } from '../../context/MembersContext'
import { useToast } from '../../context/ToastContext'
import { supabase } from '../../lib/supabase'
import { cn, MEMBER_COLORS } from '../../lib/utils'
import { Avatar, Button, Field, Input, PageHeader, Textarea } from '../../components/ui'

export default function ProfilePage() {
  const { profile, refreshProfile } = useAuth()
  const { byId, reload } = useMembers()
  const toast = useToast()
  const fileRef = useRef()
  const me = byId[profile.id] ?? profile
  const [form, setForm] = useState({ display_name: '', bio: '', birthday: '', color: '#2F5D50' })
  const [pw, setPw] = useState({ password: '', confirm: '' })
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    setForm({ display_name: profile.display_name, bio: profile.bio ?? '', birthday: profile.birthday ?? '', color: profile.color })
  }, [profile])

  async function save(e) {
    e.preventDefault()
    if (!form.display_name.trim()) return toast.error('Bitte gib einen Namen ein.')
    setSaving(true)
    const { error } = await supabase.from('profiles').update({
      display_name: form.display_name.trim(), bio: form.bio.trim() || null, birthday: form.birthday || null, color: form.color,
    }).eq('id', profile.id)
    setSaving(false)
    if (error) return toast.error(error)
    toast.success('Profil gespeichert')
    refreshProfile(); reload()
  }

  async function uploadAvatar(file) {
    if (!file) return
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return toast.error('Bitte nutze ein JPG-, PNG- oder WebP-Bild.')
    if (file.size > 5 * 1024 * 1024) return toast.error('Das Bild darf höchstens 5 MB groß sein.')
    setUploading(true)
    const path = `${profile.family_id}/${profile.id}/avatar-${Date.now()}.${file.type.split('/')[1]}`
    const { error: upErr } = await supabase.storage.from('avatars').upload(path, file, { contentType: file.type })
    if (upErr) { setUploading(false); return toast.error(upErr) }
    const old = profile.avatar_path
    const { error } = await supabase.from('profiles').update({ avatar_path: path }).eq('id', profile.id)
    if (!error && old) await supabase.storage.from('avatars').remove([old])
    setUploading(false)
    if (error) return toast.error(error)
    toast.success('Profilbild aktualisiert')
    refreshProfile(); reload()
  }

  async function changePassword(e) {
    e.preventDefault()
    if (pw.password.length < 8) return toast.error('Das Passwort braucht mindestens 8 Zeichen.')
    if (pw.password !== pw.confirm) return toast.error('Die Passwörter stimmen nicht überein.')
    setSaving(true)
    const { error } = await supabase.auth.updateUser({ password: pw.password })
    setSaving(false)
    if (error) return toast.error(error)
    setPw({ password: '', confirm: '' })
    toast.success('Passwort geändert')
  }

  return (
    <>
      <PageHeader title="Mein Profil" description="So sieht dich deine Familie." />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <form onSubmit={save} className="panel flex flex-col gap-5 p-6">
          <div className="flex items-center gap-5">
            <div className="relative">
              <Avatar member={{ ...me, color: form.color, display_name: form.display_name }} size={80} />
              <button type="button" onClick={() => fileRef.current?.click()} aria-label="Profilbild ändern"
                className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-ink text-white ring-4 ring-surface hover:bg-ink-soft">
                <Camera className="h-4 w-4" />
              </button>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { uploadAvatar(e.target.files[0]); e.target.value = '' }} />
            </div>
            <div>
              <p className="font-display text-xl font-semibold">{form.display_name || 'Dein Name'}</p>
              <p className="text-sm text-ink-muted">{uploading ? 'Bild wird hochgeladen …' : profile.email}</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Name" value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} maxLength={60} />
            <Input label="Geburtstag" type="date" value={form.birthday} onChange={(e) => setForm({ ...form, birthday: e.target.value })} />
          </div>
          <Textarea label="Über mich" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} maxLength={280} rows={2} />
          <Field label="Deine Farbe" hint="Markiert deine Termine, Aufgaben und Abwesenheiten.">
            <div className="flex flex-wrap gap-2.5">
              {MEMBER_COLORS.map((c) => (
                <button key={c} type="button" onClick={() => setForm({ ...form, color: c })} aria-label={`Farbe ${c}`} aria-pressed={form.color === c}
                  className={cn('h-9 w-9 rounded-full transition-transform', form.color === c ? 'scale-110 ring-2 ring-offset-2' : 'hover:scale-105')}
                  style={{ background: c, '--tw-ring-color': c }} />
              ))}
            </div>
          </Field>
          <div><Button type="submit" loading={saving}>Änderungen speichern</Button></div>
        </form>

        <form onSubmit={changePassword} className="panel flex flex-col gap-4 p-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><KeyRound className="h-5 w-5 text-ink-muted" /> Passwort ändern</h2>
          <Input label="Neues Passwort" type="password" autoComplete="new-password" value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} />
          <Input label="Wiederholen" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
          <div><Button type="submit" variant="secondary" loading={saving}>Passwort ändern</Button></div>
        </form>
      </div>
    </>
  )
}
