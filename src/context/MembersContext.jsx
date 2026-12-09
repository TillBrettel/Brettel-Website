import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'
import { memberColor } from '../lib/utils'

const MembersContext = createContext(null)

/** Alle Profile der Familie inkl. signierter Avatar-URLs – einmal geladen, überall genutzt. */
export function MembersProvider({ children }) {
  const { profile } = useAuth()
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    if (!profile) return
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('family_id', profile.family_id)
      .order('role', { ascending: true })
      .order('created_at', { ascending: true })
    setError(error)
    if (data) {
      const paths = data.map((m) => m.avatar_path).filter(Boolean)
      let urls = {}
      if (paths.length) {
        const { data: signed } = await supabase.storage.from('avatars').createSignedUrls(paths, 60 * 60)
        urls = Object.fromEntries((signed ?? []).map((s) => [s.path, s.signedUrl]))
      }
      setMembers(data.map((m) => ({ ...m, color: memberColor(m.color), avatar_url: m.avatar_path ? urls[m.avatar_path] : null })))
    }
    setLoading(false)
  }, [profile])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (!profile) return
    const ch = supabase
      .channel(`members-${profile.family_id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `family_id=eq.${profile.family_id}` }, load)
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [profile, load])

  const value = useMemo(() => {
    const byId = Object.fromEntries(members.map((m) => [m.id, m]))
    return {
      members,
      activeMembers: members.filter((m) => m.is_active),
      byId,
      loading,
      error,
      reload: load,
      /** Darf ich Einträge für dieses Mitglied pflegen? (spiegelt can_manage_profile in SQL) */
      canManage: (id) => {
        const t = byId[id]
        if (!t || !profile) return false
        return id === profile.id || profile.role === 'host' || (profile.member_type === 'adult' && t.member_type === 'child')
      },
    }
  }, [members, loading, error, load, profile])

  return <MembersContext.Provider value={value}>{children}</MembersContext.Provider>
}

export const useMembers = () => useContext(MembersContext)
