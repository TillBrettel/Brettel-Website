import { useEffect, useState } from 'react'
import { Lock, Trash2, Users } from 'lucide-react'
import { format } from 'date-fns'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'
import { Button, ConfirmModal, Input, Modal, Segmented, Textarea, Toggle } from '../../components/ui'

function toForm(event, defaultDate) {
  if (event) {
    const s = new Date(event.start_at), e = new Date(event.end_at)
    return {
      ...event,
      description: event.description ?? '',
      location: event.location ?? '',
      date: format(s, 'yyyy-MM-dd'),
      end_date: format(e, 'yyyy-MM-dd'),
      start_time: format(s, 'HH:mm'),
      end_time: format(e, 'HH:mm'),
    }
  }
  const d = format(defaultDate ?? new Date(), 'yyyy-MM-dd')
  return { title: '', description: '', location: '', date: d, end_date: d, start_time: '18:00', end_time: '19:00', all_day: false, visibility: 'family' }
}

export default function EventModal({ open, event, defaultDate, canEdit = true, onClose, onSaved }) {
  const toast = useToast()
  const [form, setForm] = useState(() => toForm(event, defaultDate))
  const [saving, setSaving] = useState(false)
  const [confirm, setConfirm] = useState(false)

  useEffect(() => { if (open) setForm(toForm(event, defaultDate)) }, [open, event, defaultDate])
  const set = (k) => (e) => setForm({ ...form, [k]: e?.target ? e.target.value : e })

  async function submit(e) {
    e.preventDefault()
    if (!form.title.trim()) return toast.error('Bitte gib einen Titel ein.')
    const start = form.all_day ? new Date(`${form.date}T00:00`) : new Date(`${form.date}T${form.start_time}`)
    const end = form.all_day ? new Date(`${form.end_date}T23:59`) : new Date(`${form.end_date}T${form.end_time}`)
    if (end < start) return toast.error('Das Ende liegt vor dem Beginn.')

    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      location: form.location.trim() || null,
      start_at: start.toISOString(),
      end_at: end.toISOString(),
      all_day: form.all_day,
      visibility: form.visibility,
    }
    setSaving(true)
    const { error } = event
      ? await supabase.from('events').update(payload).eq('id', event.id)
      : await supabase.from('events').insert(payload)
    setSaving(false)
    if (error) return toast.error(error)
    toast.success(event ? 'Termin gespeichert' : 'Termin eingetragen')
    onSaved?.()
    onClose()
  }

  async function remove() {
    setSaving(true)
    const { error } = await supabase.from('events').delete().eq('id', event.id)
    setSaving(false)
    setConfirm(false)
    if (error) return toast.error(error)
    toast.success('Termin gelöscht')
    onSaved?.()
    onClose()
  }

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={event ? (canEdit ? 'Termin bearbeiten' : event.title) : 'Neuer Termin'}
        footer={canEdit && <>
          {event && <Button variant="danger-ghost" icon={Trash2} className="mr-auto" onClick={() => setConfirm(true)}>Löschen</Button>}
          <Button variant="ghost" onClick={onClose}>Abbrechen</Button>
          <Button type="submit" form="event-form" loading={saving}>{event ? 'Speichern' : 'Eintragen'}</Button>
        </>}
      >
        <form id="event-form" onSubmit={submit}>
          <fieldset disabled={!canEdit} className="flex flex-col gap-4">
            <Input label="Titel" value={form.title} onChange={set('title')} maxLength={120} />
            <Toggle checked={form.all_day} onChange={set('all_day')} label="Ganztägig" />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Beginn" type="date" value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value, end_date: form.end_date < e.target.value ? e.target.value : form.end_date })} />
              {!form.all_day && <Input label="Uhrzeit" type="time" value={form.start_time} onChange={set('start_time')} />}
              <Input label="Ende" type="date" value={form.end_date} min={form.date} onChange={set('end_date')} />
              {!form.all_day && <Input label="Uhrzeit" type="time" value={form.end_time} onChange={set('end_time')} />}
            </div>
            <Input label="Ort" value={form.location} onChange={set('location')} />
            <Textarea label="Notiz" value={form.description} onChange={set('description')} rows={2} />
            <div>
              <p className="mb-1.5 text-sm font-medium text-ink-soft">Sichtbar für</p>
              <Segmented
                value={form.visibility}
                onChange={set('visibility')}
                options={[
                  { value: 'family', label: <><Users className="h-4 w-4" /> Ganze Familie</> },
                  { value: 'private', label: <><Lock className="h-4 w-4" /> Nur mich</> },
                ]}
              />
            </div>
          </fieldset>
        </form>
      </Modal>
      <ConfirmModal open={confirm} onClose={() => setConfirm(false)} onConfirm={remove} loading={saving}
        title="Termin löschen?" text={`„${event?.title}“ wird aus dem Kalender entfernt.`} />
    </>
  )
}
