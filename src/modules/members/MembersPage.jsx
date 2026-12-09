import { useState } from 'react'
import { Cake, Mail, Pencil } from 'lucide-react'
import { differenceInYears, parseISO, setYear, isBefore, startOfDay, differenceInCalendarDays, addYears } from 'date-fns'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useMembers } from '../../context/MembersContext'
import { Avatar, Badge, Button, ErrorState, Modal, PageHeader, Skeleton } from '../../components/ui'
import { fmt, memberInk, tint } from '../../lib/utils'

export function nextBirthday(birthday) {
  if (!birthday) return null
  const b = parseISO(birthday)
  const today = startOfDay(new Date())
  let next = setYear(b, today.getFullYear())
  if (isBefore(next, today)) next = addYears(next, 1)
  return { date: next, inDays: differenceInCalendarDays(next, today), turns: differenceInYears(next, b) }
}

const roleLabel = (m) => (m.role === 'host' ? 'Host' : m.member_type === 'child' ? 'Kind' : 'Erwachsen')

export default function MembersPage() {
  const { profile } = useAuth()
  const { activeMembers, loading, error, reload } = useMembers()
  const [open, setOpen] = useState(null)

  return (
    <>
      <PageHeader title="Familie" description={`${activeMembers.length} Mitglieder. Jede Person hat ihre eigene Farbe – sie markiert Termine, Aufgaben und Abwesenheiten.`} />

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-48" />)}</div>
      ) : error ? (
        <div className="panel"><ErrorState error={error} onRetry={reload} /></div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activeMembers.map((m) => {
            const bd = nextBirthday(m.birthday)
            return (
              <button key={m.id} onClick={() => setOpen(m)} className="panel overflow-hidden text-left transition-shadow hover:shadow-lift">
                <div className="h-16" style={{ background: tint(m.color, 0.75) }} />
                <div className="-mt-9 px-5 pb-5">
                  <Avatar member={m} size={64} ring className="ring-4" />
                  <div className="mt-3 flex items-center gap-2">
                    <h2 className="text-xl font-semibold">{m.display_name}</h2>
                    {m.id === profile.id && <Badge tone="outline">Du</Badge>}
                  </div>
                  <p className="text-sm text-ink-muted">{roleLabel(m)}</p>
                  {m.bio && <p className="mt-3 line-clamp-2 text-sm text-ink-soft">{m.bio}</p>}
                  {bd && (
                    <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-ink-muted">
                      <Cake className="h-4 w-4" style={{ color: memberInk(m.color) }} />
                      {bd.inDays === 0 ? `Hat heute Geburtstag – ${bd.turns}!` : `${fmt(bd.date, 'd. MMMM')} · in ${bd.inDays} Tagen`}
                    </p>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      )}

      <Modal open={Boolean(open)} onClose={() => setOpen(null)} title={open?.display_name} size="sm"
        footer={open?.id === profile.id && <Link to="/profil"><Button variant="secondary" icon={Pencil}>Profil bearbeiten</Button></Link>}>
        {open && (
          <div className="flex flex-col items-center text-center">
            <Avatar member={open} size={96} />
            <p className="mt-3 text-sm text-ink-muted">{roleLabel(open)}</p>
            {open.bio && <p className="mt-4 text-ink-soft">{open.bio}</p>}
            <dl className="mt-6 w-full space-y-3 text-left text-sm">
              {open.birthday && <div className="flex justify-between"><dt className="text-ink-muted">Geburtstag</dt><dd>{fmt(open.birthday, 'd. MMMM')}</dd></div>}
              {open.email && <div className="flex justify-between gap-4"><dt className="text-ink-muted">E-Mail</dt><dd className="flex min-w-0 items-center gap-1 truncate"><Mail className="h-3.5 w-3.5 shrink-0" />{open.email}</dd></div>}
              <div className="flex justify-between"><dt className="text-ink-muted">Dabei seit</dt><dd>{fmt(open.created_at, 'MMMM yyyy')}</dd></div>
            </dl>
          </div>
        )}
      </Modal>
    </>
  )
}
