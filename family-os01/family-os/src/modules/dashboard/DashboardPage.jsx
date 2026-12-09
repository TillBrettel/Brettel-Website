import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Eye, EyeOff, Maximize2, Minimize2, SlidersHorizontal } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { usePermissions } from '../../context/PermissionsContext'
import { useMembers } from '../../context/MembersContext'
import { useToast } from '../../context/ToastContext'
import { supabase } from '../../lib/supabase'
import { cn, fmt, greeting } from '../../lib/utils'
import { Button, IconButton, Skeleton } from '../../components/ui'
import { DEFAULT_LAYOUT, WIDGETS } from './widgets'

/** Gespeichertes Layout mit neuen Widgets ergänzen und unbekannte verwerfen */
function normalize(saved) {
  const list = (Array.isArray(saved) ? saved : []).filter((w) => WIDGETS[w.key])
  const known = new Set(list.map((w) => w.key))
  return [...list, ...DEFAULT_LAYOUT.filter((w) => !known.has(w.key))]
}

export default function DashboardPage() {
  const { profile } = useAuth()
  const { byId } = useMembers()
  const { hasModule } = usePermissions()
  const toast = useToast()
  const [layout, setLayout] = useState(null)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const me = byId[profile.id] ?? profile

  useEffect(() => {
    supabase.from('dashboard_layouts').select('widgets').eq('profile_id', profile.id).maybeSingle()
      .then(({ data }) => setLayout(normalize(data?.widgets ?? DEFAULT_LAYOUT)))
  }, [profile.id])

  // Nur Widgets, deren Modul der Nutzer sehen darf
  const allowed = useMemo(() => (layout ?? []).filter((w) => hasModule(WIDGETS[w.key].module)), [layout, hasModule])

  // Verschieben innerhalb der sichtbaren Widgets
  function move(key, dir) {
    const i = allowed.findIndex((w) => w.key === key)
    const other = allowed[i + dir]
    if (!other) return
    const a = layout.findIndex((w) => w.key === key)
    const b = layout.findIndex((w) => w.key === other.key)
    const next = [...layout]
    ;[next[a], next[b]] = [next[b], next[a]]
    setLayout(next)
  }
  const patch = (key, p) => setLayout(layout.map((w) => (w.key === key ? { ...w, ...p } : w)))

  async function save() {
    setSaving(true)
    const { error } = await supabase.from('dashboard_layouts').upsert({ profile_id: profile.id, widgets: layout })
    setSaving(false)
    if (error) return toast.error(error)
    setEditing(false)
    toast.success('Übersicht gespeichert')
  }

  const now = new Date()

  return (
    <>
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-ink-muted">{fmt(now, "EEEE, d. MMMM")}</p>
          <h1 className="mt-1 text-[2.25rem] font-semibold leading-[1.05] sm:text-[2.75rem]">
            {greeting(now)}, {me.display_name}
          </h1>
        </div>
        {editing ? (
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => { setEditing(false); supabase.from('dashboard_layouts').select('widgets').eq('profile_id', profile.id).maybeSingle().then(({ data }) => setLayout(normalize(data?.widgets ?? DEFAULT_LAYOUT))) }}>Verwerfen</Button>
            <Button onClick={save} loading={saving}>Fertig</Button>
          </div>
        ) : (
          <Button variant="secondary" icon={SlidersHorizontal} onClick={() => setEditing(true)}>Anpassen</Button>
        )}
      </header>

      {!layout ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className={cn('h-52', i === 1 && 'md:col-span-2')} />)}</div>
      ) : (
        <div className="grid grid-flow-dense gap-5 md:grid-cols-2 xl:grid-cols-3">
          {allowed.filter((w) => editing || w.visible).map((w, idx, arr) => {
            const def = WIDGETS[w.key]
            const Comp = def.component
            const span = w.size === 'wide' ? 'md:col-span-2' : ''
            if (editing) {
              return (
                <div key={w.key} className={cn('panel flex min-h-[8rem] flex-col justify-between border-dashed p-4', span, !w.visible && 'opacity-55')}>
                  <p className="font-display text-lg font-semibold">{def.label}</p>
                  <div className="mt-4 flex items-center gap-1">
                    <IconButton icon={w.visible ? Eye : EyeOff} label={w.visible ? 'Ausblenden' : 'Einblenden'} size="sm" onClick={() => patch(w.key, { visible: !w.visible })} />
                    <IconButton icon={w.size === 'wide' ? Minimize2 : Maximize2} label={w.size === 'wide' ? 'Schmal' : 'Breit'} size="sm" onClick={() => patch(w.key, { size: w.size === 'wide' ? 'normal' : 'wide' })} />
                    <span className="flex-1" />
                    <IconButton icon={ArrowUp} label="Nach vorn" size="sm" disabled={idx === 0} onClick={() => move(w.key, -1)} />
                    <IconButton icon={ArrowDown} label="Nach hinten" size="sm" disabled={idx === arr.length - 1} onClick={() => move(w.key, 1)} />
                  </div>
                </div>
              )
            }
            return <Comp key={w.key} className={span} />
          })}
        </div>
      )}
    </>
  )
}
