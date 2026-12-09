import { useMemo, useState } from 'react'
import { ListChecks, Plus, Trash2 } from 'lucide-react'
import { format } from 'date-fns'
import { useAuth } from '../../context/AuthContext'
import { useMembers } from '../../context/MembersContext'
import { useToast } from '../../context/ToastContext'
import { useRealtimeQuery } from '../../hooks/useRealtimeQuery'
import {
  Button, ConfirmModal, EmptyState, ErrorState, Field, Input, MemberPicker, Modal,
  PageHeader, Segmented, Select, Skeleton, Textarea,
} from '../../components/ui'
import TaskItem from './TaskItem'
import { deleteTask, fetchTasks, PRIORITIES, saveTask, setTaskStatus } from './api'

const EMPTY = { title: '', description: '', priority: 'medium', due_at: '' }

export default function TasksPage() {
  const { profile, isHost } = useAuth()
  const { byId, activeMembers } = useMembers()
  const toast = useToast()
  const [filter, setFilter] = useState('mine')
  const [editing, setEditing] = useState(null) // null | task-Objekt
  const [assignees, setAssignees] = useState([])
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const { data, setData, loading, error, reload } = useRealtimeQuery(fetchTasks, {
    tables: ['tasks', 'task_assignees'],
    filter: `family_id=eq.${profile.family_id}`,
  })
  const tasks = data ?? []

  const filtered = useMemo(() => {
    const mine = (t) => t.assignees.some((a) => a.profile_id === profile.id)
    const sorted = [...tasks].sort((a, b) =>
      PRIORITIES[a.priority].rank - PRIORITIES[b.priority].rank ||
      (a.due_at ?? '9').localeCompare(b.due_at ?? '9'))
    if (filter === 'mine') return sorted.filter((t) => t.status === 'open' && mine(t))
    if (filter === 'created') return sorted.filter((t) => t.status === 'open' && t.created_by === profile.id)
    if (filter === 'done') return [...tasks].filter((t) => t.status === 'done').sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''))
    return sorted.filter((t) => t.status === 'open')
  }, [tasks, filter, profile.id])

  const counts = useMemo(() => ({
    mine: tasks.filter((t) => t.status === 'open' && t.assignees.some((a) => a.profile_id === profile.id)).length,
    all: tasks.filter((t) => t.status === 'open').length,
  }), [tasks, profile.id])

  async function toggle(task) {
    const status = task.status === 'done' ? 'open' : 'done'
    setData((prev) => prev.map((t) => (t.id === task.id ? { ...t, status, completed_by: status === 'done' ? profile.id : null } : t)))
    try {
      await setTaskStatus(task.id, status)
      if (status === 'done') toast.success(`„${task.title}“ erledigt`)
    } catch (e) {
      toast.error(e)
      reload()
    }
  }

  function openEditor(task) {
    if (task) {
      setEditing({ ...task, description: task.description ?? '', due_at: task.due_at ? format(new Date(task.due_at), "yyyy-MM-dd'T'HH:mm") : '' })
      setAssignees(task.assignees.map((a) => a.profile_id))
    } else {
      setEditing({ ...EMPTY })
      setAssignees([profile.id])
    }
  }

  async function submit(e) {
    e.preventDefault()
    if (!editing.title.trim()) return toast.error('Bitte gib einen Titel ein.')
    setSaving(true)
    try {
      await saveTask({ ...editing, due_at: editing.due_at ? new Date(editing.due_at).toISOString() : null }, assignees)
      toast.success(editing.id ? 'Aufgabe gespeichert' : 'Aufgabe erstellt')
      setEditing(null)
      reload()
    } catch (err) {
      toast.error(err)
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    setSaving(true)
    try {
      await deleteTask(editing.id)
      toast.success('Aufgabe gelöscht')
      setConfirmDelete(false)
      setEditing(null)
      reload()
    } catch (err) {
      toast.error(err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Aufgaben"
        description="Verteilen, priorisieren, abhaken. Änderungen sehen alle sofort."
        actions={<Button icon={Plus} onClick={() => openEditor(null)}>Neue Aufgabe</Button>}
      />

      <Segmented
        className="mb-4 max-w-full overflow-x-auto"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'mine', label: 'Für mich', count: counts.mine },
          { value: 'all', label: 'Alle offenen', count: counts.all },
          { value: 'created', label: 'Von mir erstellt' },
          { value: 'done', label: 'Erledigt' },
        ]}
      />

      <section className="panel">
        {loading ? (
          <div className="space-y-4 p-5">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={ListChecks}
            title={filter === 'done' ? 'Noch nichts erledigt' : 'Alles erledigt'}
            text={filter === 'mine' ? 'Dir ist gerade keine offene Aufgabe zugewiesen.' : 'Hier gibt es gerade nichts zu tun.'}
            action={filter !== 'done' && <Button variant="secondary" icon={Plus} onClick={() => openEditor(null)}>Aufgabe erstellen</Button>}
          />
        ) : (
          <ul className="divide-y divide-line">
            {filtered.map((t) => (
              <TaskItem key={t.id} task={t} members={byId} me={profile} isHost={isHost} onToggle={toggle} onEdit={openEditor} />
            ))}
          </ul>
        )}
      </section>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Aufgabe bearbeiten' : 'Neue Aufgabe'}
        footer={<>
          {editing?.id && <Button variant="danger-ghost" icon={Trash2} className="mr-auto" onClick={() => setConfirmDelete(true)}>Löschen</Button>}
          <Button variant="ghost" onClick={() => setEditing(null)}>Abbrechen</Button>
          <Button type="submit" form="task-form" loading={saving}>{editing?.id ? 'Speichern' : 'Erstellen'}</Button>
        </>}
      >
        {editing && (
          <form id="task-form" onSubmit={submit} className="flex flex-col gap-4">
            <Input label="Was ist zu tun?" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} maxLength={160} />
            <Textarea label="Details" value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} rows={2} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Priorität" value={editing.priority} onChange={(e) => setEditing({ ...editing, priority: e.target.value })}>
                {Object.entries(PRIORITIES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </Select>
              <Input label="Fällig am" type="datetime-local" value={editing.due_at} onChange={(e) => setEditing({ ...editing, due_at: e.target.value })} />
            </div>
            <Field label="Zugewiesen an" hint="Zugewiesene Personen können die Aufgabe als erledigt markieren.">
              <MemberPicker members={activeMembers} value={assignees} onChange={setAssignees} />
            </Field>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={remove}
        loading={saving}
        title="Aufgabe löschen?"
        text={`„${editing?.title}“ wird für alle entfernt.`}
      />
    </>
  )
}
