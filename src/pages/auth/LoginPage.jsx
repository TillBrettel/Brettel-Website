import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Loader2, Lock, Mail } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { setRememberMe, supabase } from '../../lib/supabase'
import { errorMessage } from '../../lib/errors'
import AuthShell from './AuthShell'

/** Eingabefeld mit Symbol und Goldlinie wie im Entwurf */
function LineInput({ icon: Icon, label, ...props }) {
  return (
    <label className="group flex items-center gap-3 border-b border-line-strong py-3 transition-colors focus-within:border-pine-500">
      <Icon className="h-5 w-5 shrink-0 text-ink-muted group-focus-within:text-pine-500" strokeWidth={1.6} />
      <span className="sr-only">{label}</span>
      <input placeholder={label} className="w-full bg-transparent text-base text-ink placeholder:text-ink-muted focus:outline-none" {...props} />
    </label>
  )
}

function GoldButton({ loading, children, ...props }) {
  return (
    <button disabled={loading} className="btn-gold mt-8 flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold tracking-[0.14em] transition" {...props}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  )
}

export default function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mode, setMode] = useState('login') // login | reset | sent
  const [form, setForm] = useState({ email: '', password: '' })
  const [remember, setRemember] = useState(() => {
    try { return localStorage.getItem('fos-remember') !== '0' } catch { return true }
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (!form.email.trim() || !form.password) return setError('Bitte gib E-Mail und Passwort ein.')
    setLoading(true)
    setError('')
    setRememberMe(remember)
    const { error } = await signIn(form.email.trim(), form.password)
    setLoading(false)
    if (error) return setError(errorMessage(error))
    navigate(location.state?.from?.pathname ?? '/', { replace: true })
  }

  async function sendReset(e) {
    e.preventDefault()
    if (!form.email.trim()) return setError('Bitte gib deine E-Mail-Adresse ein.')
    setLoading(true)
    setError('')
    const { error } = await supabase.auth.resetPasswordForEmail(form.email.trim(), {
      redirectTo: `${window.location.origin}/passwort-neu`,
    })
    setLoading(false)
    if (error) return setError(errorMessage(error))
    setMode('sent')
  }

  return (
    <AuthShell>
      {mode === 'login' && (
        <form onSubmit={submit} noValidate>
          <p className="mt-3 text-center text-ink-soft">Melde dich mit deinem Familienkonto an.</p>
          <div className="mt-8 flex flex-col gap-3">
            <LineInput icon={Mail} label="E-Mail" type="email" autoComplete="email" value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <LineInput icon={Lock} label="Passwort" type="password" autoComplete="current-password" value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>

          <div className="mt-5 flex items-center justify-between text-sm">
            <label className="flex cursor-pointer items-center gap-2 text-ink-soft">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)}
                className="h-4 w-4 rounded border-line-strong bg-transparent accent-[#C9A75E]" />
              Angemeldet bleiben
            </label>
            <button type="button" onClick={() => { setMode('reset'); setError('') }} className="text-ink-soft hover:text-pine-600">
              Passwort vergessen?
            </button>
          </div>

          {error && <p role="alert" className="mt-5 rounded-xl bg-danger-50 px-3.5 py-2.5 text-sm text-danger-700">{error}</p>}
          <GoldButton type="submit" loading={loading}>ANMELDEN</GoldButton>
          <p className="mt-6 text-center text-sm text-ink-muted">Kein Zugang? Konten vergibt der Host der Familie.</p>
        </form>
      )}

      {mode === 'reset' && (
        <form onSubmit={sendReset} noValidate>
          <p className="mt-3 text-center text-ink-soft">Wir schicken dir einen Link, mit dem du ein neues Passwort festlegst.</p>
          <div className="mt-8">
            <LineInput icon={Mail} label="E-Mail" type="email" autoComplete="email" value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          {error && <p role="alert" className="mt-5 rounded-xl bg-danger-50 px-3.5 py-2.5 text-sm text-danger-700">{error}</p>}
          <GoldButton type="submit" loading={loading}>LINK SENDEN</GoldButton>
          <button type="button" onClick={() => { setMode('login'); setError('') }} className="mt-6 w-full text-center text-sm text-ink-muted hover:text-ink">
            Zurück zur Anmeldung
          </button>
        </form>
      )}

      {mode === 'sent' && (
        <div className="text-center">
          <p className="mt-3 text-ink-soft">
            Falls ein Konto zu <span className="text-ink">{form.email}</span> existiert, ist der Link unterwegs. Schau auch im Spam-Ordner nach.
          </p>
          <button type="button" onClick={() => setMode('login')} className="mt-8 text-sm text-pine-600 hover:underline">Zurück zur Anmeldung</button>
        </div>
      )}

      {import.meta.env.DEV && mode === 'login' && (
        <div className="mt-6 flex flex-wrap justify-center gap-2 border-t border-line pt-5">
          {['anna', 'thomas', 'lena', 'max'].map((n) => (
            <button key={n} type="button" className="rounded-full border border-line px-3 py-1 text-xs text-ink-muted hover:text-ink"
              onClick={() => setForm({ email: `${n}@familie.test`, password: 'familie123' })}>
              Test: {n}
            </button>
          ))}
        </div>
      )}
    </AuthShell>
  )
}
