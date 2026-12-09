import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { Button, Input, Segmented } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import AuthShell from './AuthShell'

export default function RegisterPage() {
  const { signUp } = useAuth()
  const [mode, setMode] = useState('create')
  const [form, setForm] = useState({ family_name: '', display_name: '', email: '', password: '', invite_code: '' })
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [loading, setLoading] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (form.password.length < 8) return setError('Das Passwort braucht mindestens 8 Zeichen.')
    if (!form.display_name.trim()) return setError('Bitte gib deinen Namen ein.')
    if (mode === 'create' && !form.family_name.trim()) return setError('Bitte gib einen Familiennamen ein.')
    if (mode === 'join' && !form.invite_code.trim()) return setError('Bitte gib deinen Einladungscode ein.')

    setLoading(true)
    const metadata = mode === 'create'
      ? { display_name: form.display_name.trim(), family_name: form.family_name.trim() }
      : { display_name: form.display_name.trim(), invite_code: form.invite_code.trim().toUpperCase() }
    const { data, error } = await signUp(form.email.trim(), form.password, metadata)
    setLoading(false)
    if (error) return setError(errorMessage(error))
    if (!data.session) setInfo('Fast geschafft: Wir haben dir eine E-Mail geschickt. Bestätige deine Adresse und melde dich dann an.')
  }

  if (info) {
    return (
      <AuthShell title="E-Mail bestätigen" subtitle={info}>
        <Link to="/login"><Button variant="secondary">Zur Anmeldung</Button></Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title={mode === 'create' ? 'Familie gründen' : 'Einladung annehmen'}
      subtitle={mode === 'create'
        ? 'Du wirst Host und kannst danach alle anderen einladen.'
        : 'Den Code bekommst du vom Host deiner Familie.'}
    >
      <Segmented
        className="mb-6 w-full [&>button]:flex-1 [&>button]:justify-center"
        value={mode}
        onChange={setMode}
        options={[{ value: 'create', label: 'Neue Familie' }, { value: 'join', label: 'Ich habe einen Code' }]}
      />
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {mode === 'create'
          ? <Input label="Name der Familie" placeholder="Familie Becker" value={form.family_name} onChange={set('family_name')} />
          : <Input label="Einladungscode" placeholder="z. B. 7F3A9C21D0" value={form.invite_code} onChange={set('invite_code')} className="[&_input]:font-mono [&_input]:uppercase" />}
        <Input label="Dein Name" autoComplete="given-name" value={form.display_name} onChange={set('display_name')} />
        <Input label="E-Mail" type="email" autoComplete="email" value={form.email} onChange={set('email')}
          hint={mode === 'join' ? 'Dieselbe Adresse, an die die Einladung ging.' : undefined} />
        <Input label="Passwort" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} hint="Mindestens 8 Zeichen." />
        {error && <p role="alert" className="rounded-xl bg-danger-50 px-3.5 py-2.5 text-sm text-danger-700">{error}</p>}
        <Button type="submit" size="lg" loading={loading} className="mt-2">
          {mode === 'create' ? 'Familie gründen' : 'Konto erstellen'}
        </Button>
      </form>
      <p className="mt-8 text-sm text-ink-muted">
        Schon registriert? <Link to="/login" className="font-medium text-pine-600 hover:underline">Anmelden</Link>
      </p>
    </AuthShell>
  )
}
