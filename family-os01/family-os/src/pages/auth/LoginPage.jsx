import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { Button, Input } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import AuthShell from './AuthShell'

export default function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const { error } = await signIn(form.email.trim(), form.password)
    setLoading(false)
    if (error) return setError(errorMessage(error))
    navigate(location.state?.from?.pathname ?? '/', { replace: true })
  }

  return (
    <AuthShell title="Willkommen zurück" subtitle="Melde dich mit deinem Familienkonto an.">
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Input label="E-Mail" type="email" autoComplete="email" required value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Input label="Passwort" type="password" autoComplete="current-password" required value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })} />
        {error && <p role="alert" className="rounded-xl bg-danger-50 px-3.5 py-2.5 text-sm text-danger-700">{error}</p>}
        <Button type="submit" size="lg" loading={loading} className="mt-2">Anmelden</Button>
      </form>

      <p className="mt-8 text-sm text-ink-muted">
        Noch kein Konto?{' '}
        <Link to="/registrieren" className="font-medium text-pine-600 hover:underline">Familie gründen oder Einladung annehmen</Link>
      </p>

      {import.meta.env.DEV && (
        <div className="mt-8 rounded-2xl border border-dashed border-line-strong p-4 text-sm text-ink-muted">
          <p className="font-medium text-ink-soft">Testkonten aus den Beispieldaten</p>
          <p className="mt-1">anna@ (Host), thomas@, lena@, max@familie.test – Passwort <code>familie123</code></p>
          <div className="mt-3 flex flex-wrap gap-2">
            {['anna', 'thomas', 'lena', 'max'].map((n) => (
              <button key={n} type="button" className="rounded-full bg-ink/5 px-3 py-1 text-xs font-medium text-ink-soft hover:bg-ink/10"
                onClick={() => setForm({ email: `${n}@familie.test`, password: 'familie123' })}>
                {n[0].toUpperCase() + n.slice(1)}
              </button>
            ))}
          </div>
        </div>
      )}
    </AuthShell>
  )
}
