import { useMemo, useState } from 'react'
import { Pencil, Plane, Plus, Trash2 } from 'lucide-react'
import { differenceInCalendarDays, parseISO } from 'date-fns'
import { useAuth } from '../../context/AuthContext'
import { useMembers } from '../../context/MembersContext'
import { useToast } from '../../context/ToastContext'
import { useRealtimeQuery } from '../../hooks/useRealtimeQuery'
import { supabase } from '../../lib/supabase'
import { cn, fmt, tint, toISODate } from '../../lib/utils'
import {
  Avatar, Badge, Button, ConfirmModal, EmptyState, ErrorState, Field, IconButton, Input, MemberPicker, Modal,
  PageHeader, Segmented, Select, Skeleton, Textarea,
} from '../../components/ui'
import { ABSENCE_TYPES } from '../calendar/api'

const fetchAll = () => supabase.from('absences').select('*').order('start_date')

function range(a) {
  const s = parseISO(a.start_date), e = parseISO(a.end_date)
  const days = differenceInCalendarDays(e, s) + 1
  const same = a.start_date === a.end_date
  return { label: same ? fmt(s, 'EEE, d. MMM yyyy') : `${fmt(s, 'd. MMM')} – ${fmt(e, 'd. MMM yyyy')}`, days }
}

export default function AbsencesPage() {
  const { profile } = useAuth()
  const { byId, activeMembers, canManage } = useMembers()
  const toast = useToast()
  const [tab, setTab] = useState('upcoming')
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const today = toISODate(new Date())

  const { data, loading, error, reload } = useRealtimeQuery(fetchAll, {
    tables: ['absences'], filter: `family_id=eq.${profile.family_id}`,
  })

  const { now, upcoming, past } = useMemo(() => {
    const all = data ?? []
    return {
      now: all.filter((a) => a.start_date <= today && a.end_date >= today),
      upcoming: all.filter((a) => a.start_date > today),
      past: all.filter((a) => a.end_date < today).reverse(),
    }
  }, [data, today])

  const manageable = activeMembers.filter((m) => canManage(m.id))
  const list = tab === 'past' ? past : [...now, ...upcoming]

  function open(a) {
    setForm(a ? { ...a, note: a.note ?? '' } : { profile_id: profile.id, type: 'vacation', title: '', start_date: today, end_date: today, note: '' })
  }

  async function submit(e) {
    e.preventDefault()
    if (!form.title.trim()) return toast.error('Bitte gib einen Titel ein.')
    if (form.end_date < form.start_date) return toast.error('Das Ende liegt vor dem Beginn.')
    const payload = { profile_id: form.profile_id, type: form.type, title: form.title.trim(), start_date: form.start_date, end_date: form.end_date, note: form.note.trim() || null }
    setSaving(true)
    const { error } = form.id
      ? await supabase.from('absences').update(payload).eq('id', form.id)
      : await supabase.from('absences').insert(payload)
    setSaving(false)
    if (error) return toast.error(error)
    toast.success('Abwesenheit gespeichert – sie erscheint auch im Kalender.')
    setForm(null)
    reload()
  }

  async function remove() {
    setSaving(true)
    const { error } = await supabase.from('absences').delete().eq('id', form.id)
    setSaving(false)
    setConfirm(false)
    if (error) return toast.error(error)
    setForm(null)
    reload()
  }

  return (
    <>
      <PageHeader
        title="Abwesenheiten"
        description="Urlaube, Reisen und Klassenfahrten. Alles erscheint automatisch im Familienkalender."
        actions={<Button icon={Plus} onClick={() => open(null)}>Eintragen</Button>}
      />

      {now.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-3">
          {now.map((a) => {
            const m = byId[a.profile_id]
            return (
              <div key={a.id} className="flex items-center gap-3 rounded-2xl py-2 pl-2 pr-4" style={{ background: tint(m?.color ?? '#999', 0.86) }}>
                <Avatar member={m} size={36} />
                <div>
                  <p className="text-sm font-semibold">{m?.display_name} ist unterwegs</p>
                  <p className="text-xs text-ink-soft">{a.title} · bis {fmt(a.end_date, 'EEE, d. MMM')}</p>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Segmented className="mb-4" value={tab} onChange={setTab}
        options={[{ value: 'upcoming', label: 'Aktuell & geplant', count: now.length + upcoming.length }, { value: 'past', label: 'Vergangen', count: past.length }]} />

      <section className="panel">
        {loading ? (
          <div className="space-y-3 p-5">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-14" />)}</div>
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : list.length === 0 ? (
          <EmptyState icon={Plane} title={tab === 'past' ? 'Noch keine vergangenen Einträge' : 'Alle sind zu Hause'} text="Trag Urlaube und Reisen ein, damit alle Bescheid wissen." />
        ) : (
          <ul className="divide-y divide-line">
            {list.map((a) => {
              const m = byId[a.profile_id]
              const r = range(a)
              const active = a.start_date <= today && a.end_date >= today
              return (
                <li key={a.id} className="flex items-center gap-4 px-4 py-3.5 sm:px-5">
                  <span className="h-10 w-1.5 shrink-0 rounded-full" style={{ background: m?.color }} />
                  <Avatar member={m} size={34} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      {a.title}
                      {active && <Badge tone="honey">Gerade</Badge>}
                    </p>
                    <p className={cn('text-sm', tab === 'past' ? 'text-ink-faint' : 'text-ink-muted')}>
                      {m?.display_name} · {ABSENCE_TYPES[a.type]} · {r.label} · {r.days} {r.days === 1 ? 'Tag' : 'Tage'}
                    </p>
                    {a.note && <p className="mt-0.5 text-xs text-ink-faint">{a.note}</p>}
                  </div>
                  {(a.created_by === profile.id || canManage(a.profile_id)) && (
                    <IconButton icon={Pencil} label="Bearbeiten" size="sm" onClick={() => open(a)} />
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <Modal
        open={Boolean(form)}
        onClose={() => setForm(null)}
        title={form?.id ? 'Abwesenheit bearbeiten' : 'Abwesenheit eintragen'}
        footer={<>
          {form?.id && <Button variant="danger-ghost" icon={Trash2} className="mr-auto" onClick={() => setConfirm(true)}>Löschen</Button>}
          <Button variant="ghost" onClick={() => setForm(null)}>Abbrechen</Button>
          <Button type="submit" form="absence-form" loading={saving}>Speichern</Button>
        </>}
      >
        {form && (
          <form id="absence-form" onSubmit={submit} className="flex flex-col gap-4">
            {manageable.length > 1 && (
              <Field label="Wer ist weg?" hint="Du kannst Einträge für dich und – als Erwachsener – für Kinder anlegen.">
                <MemberPicker members={manageable} value={form.profile_id} multiple={false} onChange={(id) => setForm({ ...form, profile_id: id })} />
              </Field>
            )}
            <div className="grid gap-4 sm:grid-cols-[1fr_11rem]">
              <Input label="Titel" placeholder="z. B. Skiurlaub Allgäu" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <Select label="Art" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {Object.entries(ABSENCE_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Von" type="date" value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value, end_date: form.end_date < e.target.value ? e.target.value : form.end_date })} />
              <Input label="Bis" type="date" min={form.start_date} value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
            </div>
            <Textarea label="Notiz" rows={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </form>
        )}
      </Modal>
      <ConfirmModal open={confirm} onClose={() => setConfirm(false)} onConfirm={remove} loading={saving}
        title="Abwesenheit löschen?" text={`„${form?.title}“ wird auch aus dem Kalender entfernt.`} />
    </>
  )
}
