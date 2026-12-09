import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Cake, Plane, Plus } from 'lucide-react'
import { addDays, endOfDay, startOfDay } from 'date-fns'
import { supabase } from '../../../lib/supabase'
import { useAuth } from '../../../context/AuthContext'
import { useMembers } from '../../../context/MembersContext'
import { useToast } from '../../../context/ToastContext'
import { useRealtimeQuery } from '../../../hooks/useRealtimeQuery'
import { Avatar, CheckCircle, ErrorState, Skeleton } from '../../../components/ui'
import { cn, fmt, formatQty, memberInk, parseItemInput, relativeDay, tint, toISODate } from '../../../lib/utils'
import { fetchTasks, setTaskStatus } from '../../tasks/api'
import { ABSENCE_TYPES } from '../../calendar/api'
import { nextBirthday } from '../../members/MembersPage'
import { MEALS } from '../../meals/MealsPage'

/** Rahmen für jedes Widget: Titel, Link ins Modul, Lade-/Fehlerzustand */
export function WidgetFrame({ title, to, children, loading, error, onRetry, className }) {
  return (
    <section className={cn('panel flex min-h-[13rem] flex-col p-5', className)}>
      <header className="mb-3 flex items-center justify-between">
        <h2 className="text-[1.0625rem] font-semibold">{title}</h2>
        {to && (
          <Link to={to} className="-mr-1 flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-ink/5 hover:text-ink" aria-label={`${title} öffnen`}>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        )}
      </header>
      {loading ? <div className="space-y-2.5"><Skeleton className="h-6" /><Skeleton className="h-6 w-4/5" /><Skeleton className="h-6 w-3/5" /></div>
        : error ? <ErrorState error={error} onRetry={onRetry} className="py-4" />
        : children}
    </section>
  )
}

const Empty = ({ children }) => <p className="py-2 text-sm text-ink-muted">{children}</p>

// ------------------------------------------------------------ Heute (Termine + Abwesenheiten)
function TodayWidget({ className }) {
  const { profile } = useAuth()
  const { byId } = useMembers()
  const from = startOfDay(new Date()), to = endOfDay(addDays(new Date(), 2))
  const q = useRealtimeQuery(() => supabase.from('events').select('*').lt('start_at', to.toISOString()).gte('end_at', from.toISOString()).order('start_at'),
    { tables: ['events'], filter: `family_id=eq.${profile.family_id}` })
  const events = q.data ?? []
  const byDay = [0, 1, 2].map((i) => {
    const d = addDays(from, i)
    return [d, events.filter((e) => new Date(e.start_at) <= endOfDay(d) && new Date(e.end_at) >= d)]
  })
  return (
    <WidgetFrame title="Die nächsten drei Tage" to="/kalender" loading={q.loading} error={q.error} onRetry={q.reload} className={className}>
      <div className="grid gap-4 sm:grid-cols-3">
        {byDay.map(([d, list]) => (
          <div key={d.toISOString()}>
            <p className={cn('mb-2 text-sm font-medium', list.length ? 'text-ink' : 'text-ink-muted')}>{relativeDay(d)}</p>
            {list.length === 0 ? <p className="text-sm text-ink-faint">Nichts geplant</p> : (
              <ul className="flex flex-col gap-1.5">
                {list.slice(0, 4).map((e) => (
                  <li key={e.id} className="rounded-lg px-2.5 py-1.5 text-sm" style={{ background: tint(byId[e.created_by]?.color ?? '#2F5D50', 0.88) }}>
                    <span className="block text-xs tabular-nums text-ink-muted">{e.all_day ? 'Ganztägig' : fmt(e.start_at, 'HH:mm')}</span>
                    <span className="line-clamp-1 font-medium">{e.title}</span>
                  </li>
                ))}
                {list.length > 4 && <li className="text-xs text-ink-muted">+{list.length - 4} weitere</li>}
              </ul>
            )}
          </div>
        ))}
      </div>
    </WidgetFrame>
  )
}

// ------------------------------------------------------------ Meine Aufgaben
function TasksWidget({ className }) {
  const { profile } = useAuth()
  const { byId } = useMembers()
  const toast = useToast()
  const q = useRealtimeQuery(fetchTasks, { tables: ['tasks', 'task_assignees'], filter: `family_id=eq.${profile.family_id}` })
  const mine = (q.data ?? []).filter((t) => t.status === 'open' && t.assignees.some((a) => a.profile_id === profile.id))
  async function done(t) {
    q.setData((prev) => prev.map((x) => (x.id === t.id ? { ...x, status: 'done' } : x)))
    try { await setTaskStatus(t.id, 'done'); toast.success(`„${t.title}“ erledigt`) } catch (e) { toast.error(e); q.reload() }
  }
  return (
    <WidgetFrame title="Meine Aufgaben" to="/aufgaben" loading={q.loading} error={q.error} onRetry={q.reload} className={className}>
      {mine.length === 0 ? <Empty>Keine offenen Aufgaben für dich.</Empty> : (
        <ul className="flex flex-col gap-2.5">
          {mine.slice(0, 5).map((t) => (
            <li key={t.id} className="flex items-center gap-3">
              <CheckCircle checked={false} color={byId[profile.id]?.color} onChange={() => done(t)} label={`„${t.title}“ erledigen`} />
              <span className="min-w-0 flex-1">
                <span className="line-clamp-1 text-sm font-medium">{t.title}</span>
                {t.due_at && <span className={cn('text-xs', new Date(t.due_at) < new Date() ? 'text-danger-500' : 'text-ink-muted')}>{relativeDay(t.due_at)}, {fmt(t.due_at, 'HH:mm')}</span>}
              </span>
            </li>
          ))}
          {mine.length > 5 && <li className="text-xs text-ink-muted">+{mine.length - 5} weitere</li>}
        </ul>
      )}
    </WidgetFrame>
  )
}

// ------------------------------------------------------------ Einkaufsliste mit Schnelleingabe
function ShoppingWidget({ className }) {
  const { profile } = useAuth()
  const toast = useToast()
  const [text, setText] = useState('')
  const q = useRealtimeQuery(() => supabase.from('shopping_items').select('*').eq('checked', false).order('created_at'),
    { tables: ['shopping_items'], filter: `family_id=eq.${profile.family_id}` })
  async function add(e) {
    e.preventDefault()
    if (!text.trim()) return
    const { error } = await supabase.from('shopping_items').insert(parseItemInput(text))
    if (error) return toast.error(error)
    setText('')
    q.reload()
  }
  const items = q.data ?? []
  return (
    <WidgetFrame title={`Einkauf · ${items.length} offen`} to="/einkauf" loading={q.loading} error={q.error} onRetry={q.reload} className={className}>
      <form onSubmit={add} className="mb-3 flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Schnell ergänzen …" aria-label="Zur Einkaufsliste hinzufügen"
          className="field-base h-9 py-0 text-sm" />
        <button type="submit" aria-label="Hinzufügen" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl btn-gold"><Plus className="h-4 w-4" /></button>
      </form>
      {items.length === 0 ? <Empty>Alles da.</Empty> : (
        <ul className="flex flex-wrap gap-1.5">
          {items.slice(0, 12).map((i) => (
            <li key={i.id} className="rounded-full border border-line bg-veil/[0.03] px-2.5 py-1 text-sm">
              {i.name}{i.quantity != null && <span className="text-ink-muted"> {formatQty(i.quantity)} {i.unit}</span>}
            </li>
          ))}
          {items.length > 12 && <li className="px-1 py-1 text-xs text-ink-muted">+{items.length - 12}</li>}
        </ul>
      )}
    </WidgetFrame>
  )
}

// ------------------------------------------------------------ Essen heute & morgen
function MealsWidget({ className }) {
  const { profile } = useAuth()
  const today = toISODate(new Date()), tomorrow = toISODate(addDays(new Date(), 1))
  const q = useRealtimeQuery(() => supabase.from('meal_plan_entries').select('*, recipe:recipes(title)').in('plan_date', [today, tomorrow]),
    { tables: ['meal_plan_entries'], filter: `family_id=eq.${profile.family_id}` })
  const get = (d, m) => (q.data ?? []).find((e) => e.plan_date === d && e.meal_type === m)
  return (
    <WidgetFrame title="Was gibt's?" to="/essen" loading={q.loading} error={q.error} onRetry={q.reload} className={className}>
      {[[today, 'Heute'], [tomorrow, 'Morgen']].map(([d, label]) => (
        <div key={d} className="mb-3 last:mb-0">
          <p className="mb-1 text-xs font-medium text-ink-muted">{label}</p>
          <dl className="grid grid-cols-[6.5rem_1fr] gap-y-1 text-sm">
            {MEALS.map((m) => {
              const e = get(d, m.key)
              return [
                <dt key={`${m.key}-t`} className="text-ink-muted">{m.label}</dt>,
                <dd key={`${m.key}-d`} className={cn('line-clamp-1', !e && 'text-ink-faint')}>{e ? e.recipe?.title ?? e.title : '–'}</dd>,
              ]
            })}
          </dl>
        </div>
      ))}
    </WidgetFrame>
  )
}

// ------------------------------------------------------------ Wer ist weg?
function AbsencesWidget({ className }) {
  const { profile } = useAuth()
  const { byId } = useMembers()
  const today = toISODate(new Date())
  const q = useRealtimeQuery(() => supabase.from('absences').select('*').gte('end_date', today).lte('start_date', toISODate(addDays(new Date(), 30))).order('start_date'),
    { tables: ['absences'], filter: `family_id=eq.${profile.family_id}` })
  const list = q.data ?? []
  return (
    <WidgetFrame title="Unterwegs" to="/abwesenheiten" loading={q.loading} error={q.error} onRetry={q.reload} className={className}>
      {list.length === 0 ? <Empty>In den nächsten 30 Tagen sind alle zu Hause.</Empty> : (
        <ul className="flex flex-col gap-2.5">
          {list.slice(0, 4).map((a) => {
            const m = byId[a.profile_id]
            const now = a.start_date <= today
            return (
              <li key={a.id} className="flex items-center gap-3">
                <Avatar member={m} size={30} />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1 text-sm font-medium">{m?.display_name} · {a.title}</span>
                  <span className="text-xs text-ink-muted">{now ? `bis ${fmt(a.end_date, 'd. MMM')}` : `ab ${relativeDay(a.start_date)}`} · {ABSENCE_TYPES[a.type]}</span>
                </span>
                {now && <Plane className="h-4 w-4" style={{ color: memberInk(m?.color ?? '#C9A75E') }} aria-label="gerade unterwegs" />}
              </li>
            )
          })}
        </ul>
      )}
    </WidgetFrame>
  )
}

// ------------------------------------------------------------ Familie & Geburtstage
function FamilyWidget({ className }) {
  const { activeMembers, loading } = useMembers()
  const birthdays = activeMembers.map((m) => ({ m, b: nextBirthday(m.birthday) })).filter((x) => x.b).sort((a, b) => a.b.inDays - b.b.inDays)
  return (
    <WidgetFrame title="Familie" to="/familie" loading={loading} className={className}>
      <div className="mb-4 flex -space-x-2">
        {activeMembers.map((m) => <Avatar key={m.id} member={m} size={38} ring className="ring-[3px]" />)}
      </div>
      {birthdays.length === 0 ? <Empty>Tragt eure Geburtstage im Profil ein.</Empty> : (
        <ul className="flex flex-col gap-2">
          {birthdays.slice(0, 3).map(({ m, b }) => (
            <li key={m.id} className="flex items-center gap-2 text-sm">
              <Cake className="h-4 w-4" style={{ color: memberInk(m.color) }} />
              <span className="flex-1">{m.display_name} wird {b.turns}</span>
              <span className="text-ink-muted">{b.inDays === 0 ? 'heute!' : `in ${b.inDays} T.`}</span>
            </li>
          ))}
        </ul>
      )}
    </WidgetFrame>
  )
}

// ------------------------------------------------------------ Neueste Fotos
function GalleryWidget({ className }) {
  const { profile } = useAuth()
  const [urls, setUrls] = useState({})
  const q = useRealtimeQuery(async () => {
    const res = await supabase.from('media').select('*').eq('media_type', 'image').order('created_at', { ascending: false }).limit(6)
    if (res.data?.length) {
      const { data } = await supabase.storage.from('family-media').createSignedUrls(res.data.map((m) => m.storage_path), 3600)
      setUrls(Object.fromEntries((data ?? []).map((d) => [d.path, d.signedUrl])))
    }
    return res
  }, { tables: ['media'], filter: `family_id=eq.${profile.family_id}` })
  const list = q.data ?? []
  return (
    <WidgetFrame title="Neueste Fotos" to="/galerie" loading={q.loading} error={q.error} onRetry={q.reload} className={className}>
      {list.length === 0 ? <Empty>Noch keine Fotos. Ladet in der Galerie die ersten hoch.</Empty> : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {list.map((m) => (
            <Link key={m.id} to="/galerie" className="aspect-square overflow-hidden rounded-xl bg-line">
              {urls[m.storage_path] && <img src={urls[m.storage_path]} alt={m.caption ?? ''} className="h-full w-full object-cover" loading="lazy" />}
            </Link>
          ))}
        </div>
      )}
    </WidgetFrame>
  )
}

// ------------------------------------------------------------ Stundenplan-Hinweis
function TimetableWidget({ className }) {
  return (
    <WidgetFrame title="Stundenplan" to="/stundenplan" className={className}>
      <p className="text-sm text-ink-muted">Stundenpläne der Kinder direkt aus WebUntis – inklusive Ausfällen und Vertretungen.</p>
      <Link to="/stundenplan" className="mt-auto pt-4 text-sm font-medium text-pine-600 hover:underline">Zum Stundenplan</Link>
    </WidgetFrame>
  )
}

// Registry: key -> Komponente, benötigtes Modul, Standardgröße
export const WIDGETS = {
  today: { label: 'Die nächsten drei Tage', module: 'calendar', component: TodayWidget, size: 'wide' },
  tasks: { label: 'Meine Aufgaben', module: 'tasks', component: TasksWidget, size: 'normal' },
  shopping: { label: 'Einkaufsliste', module: 'shopping', component: ShoppingWidget, size: 'normal' },
  meals: { label: 'Essen heute & morgen', module: 'meals', component: MealsWidget, size: 'normal' },
  absences: { label: 'Unterwegs', module: 'absences', component: AbsencesWidget, size: 'normal' },
  family: { label: 'Familie & Geburtstage', module: 'members', component: FamilyWidget, size: 'normal' },
  gallery: { label: 'Neueste Fotos', module: 'gallery', component: GalleryWidget, size: 'wide' },
  timetable: { label: 'Stundenplan', module: 'timetable', component: TimetableWidget, size: 'normal' },
}

export const DEFAULT_LAYOUT = Object.entries(WIDGETS).map(([key, w]) => ({ key, size: w.size, visible: key !== 'timetable' }))
