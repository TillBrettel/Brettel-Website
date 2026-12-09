import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2, Lock } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { errorMessage } from '../../lib/errors'
import AuthShell from './AuthShell'

/** Ziel des „Passwort vergessen“-Links aus der E-Mail */
export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const [ready, setReady] = useState(false)
  const [pw, setPw] = useState({ a: '', b: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    // Der Link meldet die Person kurzzeitig an (Wiederherstellungssitzung)
    supabase.auth.getSession().then(({ data }) => setReady(Boolean(data.session)))
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || session) setReady(true)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  async function submit(e) {
    e.preventDefault()
    if (pw.a.length < 8) return setError('Das Passwort braucht mindestens 8 Zeichen.')
    if (pw.a !== pw.b) return setError('Die Passwörter stimmen nicht überein.')
    setLoading(true)
    const { error } = await supabase.auth.updateUser({ password: pw.a })
    setLoading(false)
    if (error) return setError(errorMessage(error))
    navigate('/', { replace: true })
  }

  const field = (key, label) => (
    <label className="flex items-center gap-3 border-b border-line-strong py-3 focus-within:border-pine-500">
      <Lock className="h-5 w-5 text-ink-muted" strokeWidth={1.6} />
      <input type="password" autoComplete="new-password" placeholder={label} aria-label={label} value={pw[key]}
        onChange={(e) => setPw({ ...pw, [key]: e.target.value })}
        className="w-full bg-transparent text-base text-ink placeholder:text-ink-muted focus:outline-none" />
    </label>
  )

  return (
    <AuthShell>
      {!ready ? (
        <p className="mt-6 text-center text-ink-soft">
          Der Link ist ungültig oder abgelaufen. Fordere auf der Anmeldeseite unter „Passwort vergessen?“ einen neuen an.
        </p>
      ) : (
        <form onSubmit={submit} noValidate>
          <p className="mt-3 text-center text-ink-soft">Lege ein neues Passwort fest.</p>
          <div className="mt-8 flex flex-col gap-3">
            {field('a', 'Neues Passwort')}
            {field('b', 'Passwort wiederholen')}
          </div>
          {error && <p role="alert" className="mt-5 rounded-xl bg-danger-50 px-3.5 py-2.5 text-sm text-danger-700">{error}</p>}
          <button disabled={loading} className="btn-gold mt-8 flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold tracking-[0.14em]">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />} PASSWORT SPEICHERN
          </button>
        </form>
      )}
    </AuthShell>
  )
}
