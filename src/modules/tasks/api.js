import { supabase } from '../../lib/supabase'
import { unwrap } from '../../lib/errors'

export const PRIORITIES = {
  urgent: { label: 'Dringend', tone: 'danger', rank: 0 },
  high: { label: 'Hoch', tone: 'honey', rank: 1 },
  medium: { label: 'Mittel', tone: 'neutral', rank: 2 },
  low: { label: 'Niedrig', tone: 'outline', rank: 3 },
}

export const fetchTasks = () =>
  supabase
    .from('tasks')
    .select('*, assignees:task_assignees(profile_id)')
    .order('status', { ascending: true })
    .order('due_at', { ascending: true, nullsFirst: false })

export async function saveTask(task, assigneeIds) {
  const payload = {
    title: task.title.trim(),
    description: task.description?.trim() || null,
    priority: task.priority,
    due_at: task.due_at || null,
  }
  const saved = task.id
    ? unwrap(await supabase.from('tasks').update(payload).eq('id', task.id).select().single())
    : unwrap(await supabase.from('tasks').insert(payload).select().single())

  // Zuweisungen abgleichen
  const { data: current } = await supabase.from('task_assignees').select('profile_id').eq('task_id', saved.id)
  const have = new Set((current ?? []).map((a) => a.profile_id))
  const want = new Set(assigneeIds)
  const toAdd = [...want].filter((id) => !have.has(id))
  const toRemove = [...have].filter((id) => !want.has(id))
  if (toAdd.length) unwrap(await supabase.from('task_assignees').insert(toAdd.map((profile_id) => ({ task_id: saved.id, profile_id }))))
  if (toRemove.length) unwrap(await supabase.from('task_assignees').delete().eq('task_id', saved.id).in('profile_id', toRemove))
  return saved
}

export const setTaskStatus = async (id, status) =>
  unwrap(await supabase.from('tasks').update({ status }).eq('id', id).select().single())

export const deleteTask = async (id) => unwrap(await supabase.from('tasks').delete().eq('id', id))
