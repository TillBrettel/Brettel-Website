import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { memberColor } from '../lib/utils'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined) // undefined = wird geladen
  const [profile, setProfile] = useState(null)
  const [profileError, setProfileError] = useState(null)
  const [loadingProfile, setLoadingProfile] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const userId = session?.user?.id

  const loadProfile = useCallback(async () => {
    if (!userId) { setProfile(null); return }
    setLoadingProfile(true)
    const { data, error } = await supabase
      .from('profiles')
      .select('*, family:families(id, name)')
      .eq('id', userId)
      .maybeSingle()
    setProfileError(error ?? (data ? null : new Error('Zu deinem Konto gibt es kein Profil.')))
    setProfile(data ? { ...data, color: memberColor(data.color) } : null)
    setLoadingProfile(false)
  }, [userId])

  useEffect(() => { loadProfile() }, [loadProfile])

  // Eigene Profiländerungen (z. B. Rolle durch Host) live übernehmen
  useEffect(() => {
    if (!userId) return
    const ch = supabase
      .channel(`profile-${userId}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${userId}` }, loadProfile)
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [userId, loadProfile])

  const value = useMemo(() => ({
    session,
    user: session?.user ?? null,
    profile,
    family: profile?.family ?? null,
    isHost: profile?.role === 'host',
    isAdult: profile?.member_type === 'adult',
    loading: session === undefined || loadingProfile || (Boolean(userId) && !profile && !profileError),
    profileError,
    refreshProfile: loadProfile,
    signIn: (email, password) => supabase.auth.signInWithPassword({ email, password }),
    signUp: (email, password, metadata) =>
      supabase.auth.signUp({ email, password, options: { data: metadata, emailRedirectTo: window.location.origin } }),
    signOut: () => supabase.auth.signOut(),
  }), [session, profile, userId, loadingProfile, profileError, loadProfile])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
