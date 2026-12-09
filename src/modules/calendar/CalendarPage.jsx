import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Lock, MapPin, Plane, Plus } from 'lucide-react'
import {
  addDays, addMonths, endOfMonth, endOfWeek, isSameDay, isSameMonth, isToday, parseISO, startOfDay,
  startOfMonth, startOfWeek, subMonths,
} from 'date-fns'
import { useAuth } from '../../context/AuthContext'
import { useMembers } from '../../context/MembersContext'
import { usePermissions } from '../../context/PermissionsContext'
import { useRealtimeQuery } from '../../hooks/useRealtimeQuery'
import { Avatar, Button, ErrorState, IconButton, PageHeader } from '../../components/ui'
import { cn, fmt, memberInk, tint, toISODate } from '../../lib/utils'
import { ABSENCE_TYPES, fetchAbsences, fetchEvents } from './api'
import EventModal from './EventModal'

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

export default function CalendarPage() {
  const { profile, isHost } = useAuth()
  const { byId } = useMembers()
  const { hasModule } = usePermissions()
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const [selected, setSelected] = useState(() => startOfDay(new Date()))
  const [modal, setModal] = useState({ open: false, event: null })

  const gridStart = startOfWeek(startOfMonth(month), { weekStartsOn: 1 })
  const gridEnd = endOfWeek(endOfMonth(month), { weekStartsOn: 1 })
  const days = useMemo(() => {
    const out = []
    for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) out.push(d)
    return out
  }, [gridStart.getTime(), gridEnd.getTime()]) // eslint-disable-line react-hooks/exhaustive-deps

  const familyFilter = `family_id=eq.${profile.family_id}`
  const ev = useRealtimeQuery(() => fetchEvents(gridStart, addDays(gridEnd, 1)), { tables: ['events'], filter: familyFilter, deps: [gridStart.getTime()] })
  const ab = useRealtimeQuery(() => fetchAbsences(gridStart, gridEnd), { tables: ['absences'], filter: familyFilter, deps: [gridStart.getTime()] })
  const events = ev.data ?? []
  const absences = ab.data ?? []

  const eventsOn = (day) => events.filter((e) => {
    const s = startOfDay(new Date(e.start_at)), en = new Date(e.end_at)
    return day >= s && day <= en
  })
  const absencesOn = (day) => {
    const iso = toISODate(day)
    return absences.filter((a) => a.start_date <= iso && a.end_date >= iso)
  }

  const canEdit = (e) => e.created_by === profile.id || (isHost && e.visibility === 'family')
  const selEvents = eventsOn(selected)
  const selAbsences = absencesOn(selected)

  return (
    <>
      <PageHeader
        title="Kalender"
        description={hasModule('absences') ? 'Termine der Familie und wer wann unterwegs ist.' : 'Termine der Familie.'}
        actions={<Button icon={Plus} onClick={() => setModal({ open: true, event: null })}>Termin</Button>}
      />

      {(ev.error || ab.error) && <div className="panel mb-4"><ErrorState error={ev.error || ab.error} onRetry={() => { ev.reload(); ab.reload() }} /></div>}

      <div className="grid gap-5 xl:grid-cols-[1fr_22rem]">
        <section className="panel overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 sm:px-5">
            <h2 className="font-display text-2xl">{fmt(month, 'MMMM yyyy')}</h2>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="sm" onClick={() => { const t = startOfDay(new Date()); setMonth(startOfMonth(t)); setSelected(t) }}>Heute</Button>
              <IconButton icon={ChevronLeft} label="Vorheriger Monat" onClick={() => setMonth(subMonths(month, 1))} />
              <IconButton icon={ChevronRight} label="Nächster Monat" onClick={() => setMonth(addMonths(month, 1))} />
            </div>
          </div>

          <div className="grid grid-cols-7 border-t border-line text-center text-xs font-medium text-ink-muted">
            {WEEKDAYS.map((d) => <div key={d} className="py-2">{d}</div>)}
          </div>

          <div className="grid grid-cols-7 border-t border-line">
            {days.map((day) => {
              const dayEvents = eventsOn(day)
              const dayAbs = absencesOn(day)
              const sel = isSameDay(day, selected)
              return (
                <button
                  key={day.toISOString()}
                  onClick={() => setSelected(day)}
                  onDoubleClick={() => setModal({ open: true, event: null, date: day })}
                  aria-label={fmt(day, 'EEEE, d. MMMM')}
                  aria-pressed={sel}
                  className={cn(
                    'relative flex min-h-[3.75rem] flex-col items-stretch gap-1 border-b border-r border-line p-1 text-left transition-colors sm:min-h-[6.5rem] sm:p-1.5 [&:nth-child(7n)]:border-r-0',
                    !isSameMonth(day, month) && 'bg-canvas/60 text-ink-faint',
                    sel ? 'bg-pine-50/80' : 'hover:bg-canvas',
                  )}
                >
                  <span className={cn(
                    'flex h-6 w-6 items-center justify-center self-center rounded-full text-[0.8125rem] tabular-nums sm:self-start',
                    isToday(day) && 'btn-gold font-semibold',
                    sel && !isToday(day) && 'bg-pine-200 font-semibold text-pine-800',
                  )}>{fmt(day, 'd')}</span>

                  {/* Abwesenheiten als farbige Balken */}
                  {dayAbs.length > 0 && (
                    <span className="flex gap-0.5 px-0.5">
                      {dayAbs.map((a) => <span key={a.id} className="h-1 flex-1 rounded-full" style={{ background: byId[a.profile_id]?.color }} title={`${byId[a.profile_id]?.display_name}: ${a.title}`} />)}
                    </span>
                  )}

                  {/* Desktop: Titel; Mobil: Punkte */}
                  <span className="hidden flex-col gap-0.5 sm:flex">
                    {dayEvents.slice(0, 3).map((e) => (
                      <span key={e.id} className="truncate rounded-md px-1.5 py-0.5 text-[0.6875rem] font-medium leading-4"
                        style={{ background: tint(byId[e.created_by]?.color ?? '#2F5D50', 0.84), color: memberInk(byId[e.created_by]?.color ?? '#C9A75E') }}>
                        {!e.all_day && isSameDay(parseISO(e.start_at), day) && <span className="tabular-nums">{fmt(e.start_at, 'HH:mm')} </span>}
                        {e.title}
                      </span>
                    ))}
                    {dayEvents.length > 3 && <span className="px-1.5 text-[0.6875rem] text-ink-muted">+{dayEvents.length - 3} weitere</span>}
                  </span>
                  <span className="flex justify-center gap-0.5 sm:hidden">
                    {dayEvents.slice(0, 3).map((e) => <span key={e.id} className="h-1.5 w-1.5 rounded-full" style={{ background: byId[e.created_by]?.color }} />)}
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        {/* Tagesdetail */}
        <aside className="panel h-fit p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-ink-muted">{fmt(selected, 'EEEE')}</p>
              <h2 className="font-display text-3xl">{fmt(selected, 'd. MMMM')}</h2>
            </div>
            <IconButton icon={Plus} label="Termin an diesem Tag" onClick={() => setModal({ open: true, event: null, date: selected })} />
          </div>

          {selAbsences.length > 0 && (
            <ul className="mt-4 flex flex-col gap-2">
              {selAbsences.map((a) => (
                <li key={a.id} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm" style={{ background: tint(byId[a.profile_id]?.color ?? '#999', 0.88) }}>
                  <Plane className="h-4 w-4 shrink-0" style={{ color: memberInk(byId[a.profile_id]?.color ?? '#C9A75E') }} />
                  <span className="min-w-0 flex-1 truncate"><b className="font-medium">{byId[a.profile_id]?.display_name}</b> · {a.title}</span>
                  <span className="text-xs text-ink-muted">{ABSENCE_TYPES[a.type]}</span>
                </li>
              ))}
            </ul>
          )}

          {selEvents.length === 0 ? (
            <p className="mt-6 text-sm text-ink-muted">Keine Termine. Doppelklick auf einen Tag legt direkt einen an.</p>
          ) : (
            <ul className="mt-4 flex flex-col">
              {selEvents.map((e) => {
                const owner = byId[e.created_by]
                return (
                  <li key={e.id}>
                    <button onClick={() => setModal({ open: true, event: e })} className="flex w-full gap-3 rounded-xl p-2 text-left hover:bg-canvas">
                      <span className="mt-1 w-1 self-stretch rounded-full" style={{ background: owner?.color }} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm tabular-nums text-ink-muted">
                          {e.all_day ? 'Ganztägig' : `${fmt(e.start_at, 'HH:mm')} – ${fmt(e.end_at, 'HH:mm')}`}
                        </span>
                        <span className="flex items-center gap-1.5 font-medium">
                          {e.title}
                          {e.visibility === 'private' && <Lock className="h-3.5 w-3.5 text-ink-faint" aria-label="Privat" />}
                        </span>
                        {e.location && <span className="mt-0.5 flex items-center gap-1 text-xs text-ink-muted"><MapPin className="h-3 w-3" />{e.location}</span>}
                      </span>
                      {owner && <Avatar member={owner} size={24} />}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </aside>
      </div>

      <EventModal
        open={modal.open}
        event={modal.event}
        defaultDate={modal.date}
        canEdit={!modal.event || canEdit(modal.event)}
        onClose={() => setModal({ open: false, event: null })}
        onSaved={ev.reload}
      />
    </>
  )
}
