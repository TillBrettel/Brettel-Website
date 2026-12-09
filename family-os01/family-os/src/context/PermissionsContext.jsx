import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'

const PermissionsContext = createContext(null)

/**
 * Lädt die effektiven Modulrechte über die SQL-Funktion get_my_modules().
 * Das Frontend blendet damit nur aus – durchgesetzt wird per RLS.
 * Änderungen durch den Host kommen per Realtime sofort an.
 */
export function PermissionsProvider({ children }) {
  const { profile } = useAuth()
  const [modules, setModules] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    if (!profile) return
    const { data, error } = await supabase.rpc('get_my_modules')
    setError(error)
    if (data) setModules(data)
    setLoading(false)
  }, [profile])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (!profile) return
    const ch = supabase
      .channel(`permissions-${profile.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'family_modules', filter: `family_id=eq.${profile.family_id}` }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'member_module_access', filter: `profile_id=eq.${profile.id}` }, load)
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [profile, load])

  const value = useMemo(() => {
    const map = Object.fromEntries(modules.map((m) => [m.module_key, m]))
    return {
      modules,
      loading,
      error,
      reload: load,
      hasModule: (key) => Boolean(map[key]?.has_access),
      moduleState: (key) => map[key],
    }
  }, [modules, loading, error, load])

  return <PermissionsContext.Provider value={value}>{children}</PermissionsContext.Provider>
}

export const usePermissions = () => useContext(PermissionsContext)
