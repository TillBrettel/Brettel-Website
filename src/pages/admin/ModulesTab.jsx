import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useRealtimeQuery } from '../../hooks/useRealtimeQuery'
import { supabase } from '../../lib/supabase'
import { moduleByKey } from '../../lib/modules'
import { Badge, ErrorState, Skeleton, Toggle } from '../../components/ui'

export const fetchFamilyModules = () =>
  supabase.from('family_modules').select('module_key, enabled, module:modules(name, description, sort_order, is_core)')

export default function ModulesTab() {
  const { profile } = useAuth()
  const toast = useToast()
  const { data, setData, loading, error, reload } = useRealtimeQuery(fetchFamilyModules, {
    tables: ['family_modules'], filter: `family_id=eq.${profile.family_id}`,
  })
  const rows = [...(data ?? [])].sort((a, b) => a.module.sort_order - b.module.sort_order)

  async function toggle(row) {
    const enabled = !row.enabled
    setData((prev) => prev.map((r) => (r.module_key === row.module_key ? { ...r, enabled } : r)))
    const { error } = await supabase.from('family_modules').update({ enabled }).eq('family_id', profile.family_id).eq('module_key', row.module_key)
    if (error) { toast.error(error); reload() }
    else toast.success(`${row.module.name} ${enabled ? 'für die Familie aktiviert' : 'für die Familie deaktiviert'}`)
  }

  if (loading) return <Skeleton className="h-96" />
  if (error) return <div className="panel"><ErrorState error={error} onRetry={reload} /></div>

  return (
    <section className="panel divide-y divide-line">
      <p className="px-5 py-4 text-sm text-ink-muted">
        Ein ausgeschaltetes Modul verschwindet für alle. Erst wenn es hier aktiv ist, greifen die Freigaben unter „Zugriffe“.
      </p>
      {rows.map((r) => {
        const Icon = moduleByKey[r.module_key]?.icon
        return (
          <div key={r.module_key} className="flex items-center gap-4 px-5 py-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pine-50 text-pine-600">
              {Icon && <Icon className="h-5 w-5" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 font-medium">{r.module.name}{r.module.is_core && <Badge tone="outline">Immer aktiv</Badge>}</p>
              <p className="text-sm text-ink-muted">{r.module.description}</p>
            </div>
            <Toggle checked={r.enabled} disabled={r.module.is_core} onChange={() => toggle(r)} label={`${r.module.name} aktivieren`} size="sm" />
          </div>
        )
      })}
    </section>
  )
}
