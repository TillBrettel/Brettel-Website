import { Fragment, useMemo } from 'react'
import { Check, Minus } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useMembers } from '../../context/MembersContext'
import { useToast } from '../../context/ToastContext'
import { useRealtimeQuery } from '../../hooks/useRealtimeQuery'
import { supabase } from '../../lib/supabase'
import { moduleByKey } from '../../lib/modules'
import { Avatar, ErrorState, Skeleton } from '../../components/ui'
import { cn } from '../../lib/utils'
import { fetchFamilyModules } from './ModulesTab'

/**
 * Matrix Mitglied × Modul.
 * Kein Eintrag in member_module_access = freigegeben; Sperre = Eintrag mit allowed=false.
 * Global deaktivierte Module sind hier gesperrt (globale Aktivierung ist Voraussetzung).
 */
export default function AccessTab() {
  const { profile } = useAuth()
  const { activeMembers } = useMembers()
  const toast = useToast()
  const filter = `family_id=eq.${profile.family_id}`

  const fm = useRealtimeQuery(fetchFamilyModules, { tables: ['family_modules'], filter })
  const access = useRealtimeQuery(() => supabase.from('member_module_access').select('*'), { tables: ['member_module_access'] })

  const modules = useMemo(() => [...(fm.data ?? [])].filter((m) => !m.module.is_core).sort((a, b) => a.module.sort_order - b.module.sort_order), [fm.data])
  const blocked = useMemo(() => new Set((access.data ?? []).filter((a) => !a.allowed).map((a) => `${a.profile_id}:${a.module_key}`)), [access.data])
  const isAllowed = (pid, key) => !blocked.has(`${pid}:${key}`)

  async function setAccess(pairs, allowed) {
    // Optimistisch aktualisieren
    access.setData((prev) => {
      const rest = (prev ?? []).filter((a) => !pairs.some(([p, k]) => a.profile_id === p && a.module_key === k))
      return allowed ? rest : [...rest, ...pairs.map(([profile_id, module_key]) => ({ profile_id, module_key, allowed: false }))]
    })
    let error
    if (allowed) {
      for (const [pid, key] of pairs) {
        const res = await supabase.from('member_module_access').delete().eq('profile_id', pid).eq('module_key', key)
        error = error ?? res.error
      }
    } else {
      ({ error } = await supabase.from('member_module_access').upsert(pairs.map(([profile_id, module_key]) => ({ profile_id, module_key, allowed: false }))))
    }
    if (error) { toast.error(error); access.reload() }
  }

  const bulk = (key, type, allowed) =>
    setAccess(activeMembers.filter((m) => !type || m.member_type === type).map((m) => [m.id, key]), allowed)

  if (fm.loading || access.loading) return <Skeleton className="h-96" />
  if (fm.error || access.error) return <div className="panel"><ErrorState error={fm.error || access.error} onRetry={() => { fm.reload(); access.reload() }} /></div>

  return (
    <section className="panel overflow-x-auto">
      <p className="px-5 py-4 text-sm text-ink-muted">
        Klick auf ein Feld, um ein Modul für eine Person zu sperren oder freizugeben. Unter jeder Spalte kannst du Erwachsene oder Kinder gesammelt umschalten.
      </p>
      <table className="w-full min-w-[46rem] border-collapse text-sm">
        <thead>
          <tr className="border-y border-line">
            <th className="sticky left-0 bg-surface px-5 py-3 text-left font-medium text-ink-muted">Mitglied</th>
            {modules.map((m) => {
              const Icon = moduleByKey[m.module_key]?.icon
              return (
                <th key={m.module_key} className={cn('px-2 py-3 text-center font-medium', !m.enabled && 'text-ink-faint')}>
                  <span className="flex flex-col items-center gap-1">
                    {Icon && <Icon className="h-4 w-4" />}
                    <span className="text-xs">{m.module.name}</span>
                  </span>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {activeMembers.map((p) => (
            <tr key={p.id} className="border-b border-line">
              <td className="sticky left-0 bg-surface px-5 py-2.5">
                <span className="flex items-center gap-2.5">
                  <Avatar member={p} size={28} />
                  <span>
                    <span className="block font-medium">{p.display_name}</span>
                    <span className="block text-xs text-ink-muted">{p.role === 'host' ? 'Host' : p.member_type === 'child' ? 'Kind' : 'Erwachsen'}</span>
                  </span>
                </span>
              </td>
              {modules.map((m) => {
                const on = m.enabled && isAllowed(p.id, m.module_key)
                return (
                  <td key={m.module_key} className="px-2 py-2.5 text-center">
                    <button
                      disabled={!m.enabled}
                      onClick={() => setAccess([[p.id, m.module_key]], !isAllowed(p.id, m.module_key))}
                      aria-label={`${m.module.name} für ${p.display_name} ${on ? 'sperren' : 'freigeben'}`}
                      aria-pressed={on}
                      title={!m.enabled ? 'Modul ist global deaktiviert' : undefined}
                      className={cn('mx-auto flex h-8 w-8 items-center justify-center rounded-lg transition-colors',
                        !m.enabled ? 'cursor-not-allowed bg-canvas text-ink-faint'
                          : on ? 'bg-pine-600 text-white hover:bg-pine-700' : 'border border-dashed border-line-strong text-ink-faint hover:border-danger-500 hover:text-danger-500')}
                    >
                      {on ? <Check className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
          <tr>
            <td className="sticky left-0 bg-surface px-5 py-3 text-xs text-ink-muted">Gesammelt</td>
            {modules.map((m) => (
              <td key={m.module_key} className="px-1 py-3 align-top">
                {m.enabled ? (
                  <div className="flex flex-col items-center gap-1 text-2xs">
                    {[['adult', 'Erwachsene'], ['child', 'Kinder']].map(([type, label]) => {
                      const group = activeMembers.filter((x) => x.member_type === type)
                      if (!group.length) return null
                      const allOn = group.every((x) => isAllowed(x.id, m.module_key))
                      return (
                        <Fragment key={type}>
                          <button onClick={() => bulk(m.module_key, type, !allOn)}
                            className="rounded-md px-1.5 py-0.5 text-ink-muted hover:bg-ink/5 hover:text-ink">
                            {label} {allOn ? 'sperren' : 'freigeben'}
                          </button>
                        </Fragment>
                      )
                    })}
                  </div>
                ) : <p className="text-center text-2xs text-ink-faint">global aus</p>}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </section>
  )
}
