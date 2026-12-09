import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, GraduationCap, Link2, RefreshCw, Unlink } from 'lucide-react'
import { addDays, addWeeks, isToday, startOfWeek, subWeeks } from 'date-fns'
import { useAuth } from '../../context/AuthContext'
import { useMembers } from '../../context/MembersContext'
import { useToast } from '../../context/ToastContext'
import { invokeFunction, supabase } from '../../lib/supabase'
import { cn, fmt, toISODate } from '../../lib/utils'
import {
  Badge, Button, ConfirmModal, EmptyState, ErrorState, IconButton, Input, MemberPicker, Modal, PageHeader, Skeleton,
} from '../../components/ui'
import { demoWeek } from './demo'

export default function TimetablePage() {
  const { profile } = useAuth()
  const { activeMembers } = useMembers()
  const toast = useToast()
  const children = activeMembers.filter((m) => m.member_type === 'child')
  const [who, setWho] = useState(() => (profile.member_type === 'child' ? profile.id : children[0]?.id ?? profile.id))
  const [week, setWeek] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }))
  const [status, setStatus] = useState(null)
  const [lessons, setLessons] = useState(null)
  const [demo, setDemo] = useState(false)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [connectOpen, setConnectOpen] = useState(false)
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)
  const [form, setForm] = useState({ server: '', school: '', username: '', password: '' })
  const [busy, setBusy] = useState(false)
  const days = useMemo(() => Array.from({ length: 5 }, (_, i) => addDays(week, i)), [week])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    setDemo(false)
    const { data, error } = await supabase.rpc('untis_connection_status', { p_profile: who })
    if (error) { setError(error); setLoading(false); return }
    const st = data?.[0] ?? { connected: false, can_manage: false }
    setStatus(st)
    if (st.connected) {
      try {
        const res = await invokeFunction('untis', { action: 'timetable', profile_id: who, start: toISODate(week), end: toISODate(addDays(week, 4)) })
        setLessons(res.lessons)
      } catch (e) {
        setError(e)
        setLessons(null)
      }
    } else {
      setLessons(null)
    }
    setLoading(false)
  }, [who, week])

  useEffect(() => { load() }, [load])

  // Erwachsene sehen standardmäßig den Plan des ersten Kindes, sobald die Mitglieder geladen sind
  const firstChild = children[0]?.id
  useEffect(() => {
    if (profile.member_type === 'adult' && firstChild) setWho((w) => (w === profile.id ? firstChild : w))
  }, [firstChild, profile.id, profile.member_type])

  async function connect(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await invokeFunction('untis', { action: 'connect', profile_id: who, ...form })
      toast.success('WebUntis verbunden')
      setConnectOpen(false)
      setForm({ server: '', school: '', username: '', password: '' })
      load()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function disconnect() {
    setBusy(true)
    try {
      await invokeFunction('untis', { action: 'disconnect', profile_id: who })
      toast.success('Verbindung getrennt')
      setConfirmDisconnect(false)
      load()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  const shown = demo ? demoWeek(week) : lessons
  const times = useMemo(() => [...new Set((shown ?? []).map((l) => `${l.start}|${l.end}`))].sort(), [shown])
  const cell = (day, t) => (shown ?? []).filter((l) => l.date === toISODate(day) && `${l.start}|${l.end}` === t)

  return (
    <>
      <PageHeader
        title="Stundenplan"
        description="Direkt aus WebUntis. Zugangsdaten bleiben verschlüsselt auf dem Server."
        actions={status?.connected && <>
          <Button variant="ghost" icon={RefreshCw} onClick={load} disabled={loading}>Aktualisieren</Button>
          {status.can_manage && <Button variant="ghost" icon={Unlink} onClick={() => setConfirmDisconnect(true)}>Trennen</Button>}
        </>}
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        {activeMembers.length > 1 && (
          <MemberPicker members={profile.member_type === 'child' ? [profile] : [...children, ...activeMembers.filter((m) => m.member_type === 'adult')]}
            value={who} multiple={false} onChange={setWho} />
        )}
        <div className="flex items-center gap-1">
          <IconButton icon={ChevronLeft} label="Vorherige Woche" onClick={() => setWeek(subWeeks(week, 1))} />
          <span className="min-w-[9.5rem] text-center text-sm font-medium tabular-nums">{fmt(week, 'd. MMM')} – {fmt(addDays(week, 4), 'd. MMM')}</span>
          <IconButton icon={ChevronRight} label="Nächste Woche" onClick={() => setWeek(addWeeks(week, 1))} />
        </div>
      </div>

      {loading ? <Skeleton className="h-96" /> : error ? (
        <div className="panel"><ErrorState error={error} onRetry={load} /></div>
      ) : !shown ? (
        <div className="panel">
          <EmptyState
            icon={GraduationCap}
            title="Kein Untis-Konto verbunden"
            text={status?.can_manage
              ? 'Verbinde das WebUntis-Konto, um den Stundenplan hier zu sehen. Du findest Server und Schulname in der Adresszeile von WebUntis.'
              : 'Für dieses Profil ist noch kein Stundenplan verbunden.'}
            action={<div className="flex flex-wrap justify-center gap-2">
              {status?.can_manage && <Button icon={Link2} onClick={() => setConnectOpen(true)}>WebUntis verbinden</Button>}
              <Button variant="secondary" onClick={() => setDemo(true)}>Beispielwoche ansehen</Button>
            </div>}
          />
        </div>
      ) : (
        <div className="panel overflow-x-auto">
          {demo && <p className="border-b border-line bg-honey-100 px-5 py-2 text-sm text-honey-700">Beispieldaten – verbinde WebUntis für den echten Stundenplan.</p>}
          {times.length === 0 ? <EmptyState icon={GraduationCap} title="Keine Stunden in dieser Woche" text="Ferien? Dann genießt die freie Zeit." /> : (
            <table className="w-full min-w-[42rem] border-collapse text-sm">
              <thead>
                <tr>
                  <th className="w-24 border-b border-line" />
                  {days.map((d) => (
                    <th key={d.toISOString()} className={cn('border-b border-line px-2 py-3 text-left font-normal', isToday(d) && 'bg-honey-100')}>
                      <span className="block text-xs text-ink-muted">{fmt(d, 'EEEE')}</span>
                      <span className="font-display text-base font-semibold">{fmt(d, 'd. MMM')}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {times.map((t) => {
                  const [s, e] = t.split('|')
                  return (
                    <tr key={t}>
                      <td className="border-b border-line px-4 py-2 align-top text-xs tabular-nums text-ink-muted">{s}<br />{e}</td>
                      {days.map((d) => (
                        <td key={d.toISOString()} className={cn('border-b border-line p-1 align-top', isToday(d) && 'bg-honey-100/40')}>
                          {cell(d, t).map((l) => (
                            <div key={l.id} className={cn('rounded-lg px-2.5 py-1.5',
                              l.status === 'cancelled' ? 'bg-danger-50 text-ink-muted' : l.status === 'changed' ? 'bg-honey-100' : 'bg-pine-50')}>
                              <p className={cn('font-semibold', l.status === 'cancelled' && 'line-through')} title={l.subjectLong}>{l.subjectLong || l.subject}</p>
                              <p className="text-xs text-ink-muted">{[l.room, l.teacher].filter(Boolean).join(' · ')}</p>
                              {l.info && <Badge tone={l.status === 'cancelled' ? 'danger' : 'honey'} className="mt-1">{l.info}</Badge>}
                            </div>
                          ))}
                        </td>
                      ))}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      <Modal
        open={connectOpen}
        onClose={() => setConnectOpen(false)}
        title="WebUntis verbinden"
        description="Das Passwort wird verschlüsselt gespeichert und nur von unserem Server verwendet."
        footer={<>
          <Button variant="ghost" onClick={() => setConnectOpen(false)}>Abbrechen</Button>
          <Button type="submit" form="untis-form" loading={busy}>Verbinden</Button>
        </>}
      >
        <form id="untis-form" onSubmit={connect} className="flex flex-col gap-4">
          <Input label="Server" placeholder="nessa.webuntis.com" value={form.server} onChange={(e) => setForm({ ...form, server: e.target.value })} />
          <Input label="Schule" placeholder="z. B. gym-musterstadt" value={form.school} onChange={(e) => setForm({ ...form, school: e.target.value })}
            hint="Steht in der WebUntis-Adresse hinter „school=“." />
          <Input label="Benutzername" autoComplete="off" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
          <Input label="Passwort" type="password" autoComplete="off" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </form>
      </Modal>
      <ConfirmModal open={confirmDisconnect} onClose={() => setConfirmDisconnect(false)} onConfirm={disconnect} loading={busy}
        title="WebUntis trennen?" text="Die gespeicherten Zugangsdaten werden gelöscht." confirmLabel="Trennen" />
    </>
  )
}
