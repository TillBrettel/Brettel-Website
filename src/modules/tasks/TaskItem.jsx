import { CalendarClock, Pencil } from 'lucide-react'
import { isPast } from 'date-fns'
import { AvatarStack, Badge, CheckCircle, IconButton } from '../../components/ui'
import { cn, fmt, relativeDay } from '../../lib/utils'
import { PRIORITIES } from './api'

export default function TaskItem({ task, members, me, isHost, onToggle, onEdit, compact }) {
  const assignees = task.assignees.map((a) => members[a.profile_id]).filter(Boolean)
  const isAssignee = task.assignees.some((a) => a.profile_id === me.id)
  const canToggle = isAssignee || task.created_by === me.id || isHost
  const canEdit = task.created_by === me.id || isHost
  const done = task.status === 'done'
  const overdue = !done && task.due_at && isPast(new Date(task.due_at))
  const color = assignees[0]?.color ?? members[task.created_by]?.color

  return (
    <li className={cn('group flex items-start gap-3 py-3', !compact && 'px-4 sm:px-5')}>
      <div className="pt-0.5">
        <CheckCircle
          checked={done}
          color={color}
          disabled={!canToggle}
          label={done ? `„${task.title}“ wieder öffnen` : `„${task.title}“ erledigen`}
          onChange={() => onToggle(task)}
        />
      </div>
      <div className="min-w-0 flex-1">
        <p className={cn('text-[0.9375rem] font-medium leading-6', done && 'text-ink-faint line-through decoration-ink-faint/60')}>
          {task.title}
        </p>
        {!compact && task.description && <p className="mt-0.5 line-clamp-2 text-sm text-ink-muted">{task.description}</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
          {!done && task.priority !== 'medium' && <Badge tone={PRIORITIES[task.priority].tone}>{PRIORITIES[task.priority].label}</Badge>}
          {task.due_at && (
            <span className={cn('inline-flex items-center gap-1', overdue ? 'font-medium text-danger-500' : 'text-ink-muted')}>
              <CalendarClock className="h-3.5 w-3.5" />
              {overdue ? 'Überfällig · ' : ''}{relativeDay(task.due_at)}, {fmt(task.due_at, 'HH:mm')}
            </span>
          )}
          {done && task.completed_by && members[task.completed_by] && (
            <span className="text-ink-faint">erledigt von {members[task.completed_by].display_name}</span>
          )}
        </div>
      </div>
      {assignees.length > 0 && <AvatarStack members={assignees} size={compact ? 22 : 26} />}
      {!compact && canEdit && (
        <IconButton icon={Pencil} label="Aufgabe bearbeiten" size="sm" onClick={() => onEdit(task)} className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100" />
      )}
    </li>
  )
}
