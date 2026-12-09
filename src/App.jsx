import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { PermissionsProvider } from './context/PermissionsContext'
import { MembersProvider } from './context/MembersContext'
import { ToastProvider } from './context/ToastContext'
import AppLayout from './components/layout/AppLayout'
import { FullscreenLoader, RedirectIfAuthed, RequireAuth, RequireHost, RequireModule } from './components/layout/Guards'
import { MODULES } from './lib/modules'
import { isConfigured } from './lib/supabase'
import { Button, ErrorState } from './components/ui'
import LoginPage from './pages/auth/LoginPage'
import SetupPage from './pages/SetupPage'
import ResetPasswordPage from './pages/auth/ResetPasswordPage'

const AdminPage = lazy(() => import('./pages/admin/AdminPage'))
const ProfilePage = lazy(() => import('./pages/settings/ProfilePage'))

function AuthedApp() {
  const { profile, profileError, signOut } = useAuth()
  if (profile && !profile.is_active) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-2xl font-semibold">Dein Konto ist deaktiviert</h1>
        <p className="max-w-sm text-ink-muted">Der Host deiner Familie hat den Zugriff pausiert. Sprich ihn an, wenn das ein Versehen ist.</p>
        <Button variant="secondary" onClick={signOut}>Abmelden</Button>
      </div>
    )
  }
  if (profileError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center">
        <ErrorState error={profileError} />
        <Button variant="secondary" onClick={signOut}>Abmelden</Button>
      </div>
    )
  }
  return (
    <MembersProvider>
      <PermissionsProvider>
        <Routes>
          <Route element={<AppLayout />}>
            {MODULES.map(({ key, path, component: Page }) => (
              <Route key={key} path={path} element={<RequireModule moduleKey={key}><Page /></RequireModule>} />
            ))}
            <Route path="/verwaltung" element={<RequireHost><AdminPage /></RequireHost>} />
            <Route path="/profil" element={<ProfilePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </PermissionsProvider>
    </MembersProvider>
  )
}

export default function App() {
  if (!isConfigured) return <SetupPage />
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<FullscreenLoader />}>
            <Routes>
              <Route path="/login" element={<RedirectIfAuthed><LoginPage /></RedirectIfAuthed>} />
              <Route path="/registrieren" element={<Navigate to="/login" replace />} />
              <Route path="/passwort-neu" element={<ResetPasswordPage />} />
              <Route path="/*" element={<RequireAuth><AuthedApp /></RequireAuth>} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  )
}
