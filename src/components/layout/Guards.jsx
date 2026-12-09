import { Navigate, useLocation } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { usePermissions } from '../../context/PermissionsContext'
import { moduleByKey } from '../../lib/modules'
import { Button, EmptyState, LoadingBlock } from '../ui'
import { Link } from 'react-router-dom'

export function RequireAuth({ children }) {
  const { session, loading } = useAuth()
  const location = useLocation()
  if (session === undefined || (session && loading)) return <FullscreenLoader />
  if (!session) return <Navigate to="/login" replace state={{ from: location }} />
  return children
}

export function RedirectIfAuthed({ children }) {
  const { session } = useAuth()
  if (session === undefined) return <FullscreenLoader />
  if (session) return <Navigate to="/" replace />
  return children
}

/** Frontend-Schutz pro Modul. Die eigentliche Absicherung passiert per RLS. */
export function RequireModule({ moduleKey, children }) {
  const { hasModule, loading, moduleState } = usePermissions()
  if (loading) return <LoadingBlock />
  if (!hasModule(moduleKey)) {
    const state = moduleState(moduleKey)
    const label = moduleByKey[moduleKey]?.label ?? 'Dieses Modul'
    return (
      <EmptyState
        icon={Lock}
        title={`${label} ist für dich nicht freigeschaltet`}
        text={state && !state.global_enabled
          ? 'Der Host hat dieses Modul für die ganze Familie ausgeschaltet.'
          : 'Der Host hat dieses Modul für dein Konto gesperrt. Frag ihn, wenn du Zugriff brauchst.'}
        action={<Link to="/"><Button variant="secondary">Zur Übersicht</Button></Link>}
      />
    )
  }
  return children
}

export function RequireHost({ children }) {
  const { isHost } = useAuth()
  if (!isHost) {
    return (
      <EmptyState
        icon={Lock}
        title="Nur für den Host"
        text="Die Verwaltung können nur Hosts der Familie öffnen."
        action={<Link to="/"><Button variant="secondary">Zur Übersicht</Button></Link>}
      />
    )
  }
  return children
}

export function FullscreenLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <LoadingBlock label="Family OS startet …" />
    </div>
  )
}
