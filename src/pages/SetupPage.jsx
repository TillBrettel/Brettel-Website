export default function SetupPage() {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="panel max-w-xl p-8">
        <h1 className="text-2xl font-semibold">Supabase ist noch nicht verbunden</h1>
        <p className="mt-2 text-ink-muted">Lege eine <code>.env</code>-Datei im Projektordner an und starte den Dev-Server neu:</p>
        <pre className="mt-4 overflow-x-auto rounded-xl bg-pine-50 p-4 text-sm text-ink">{`VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=<anon key aus "supabase status">`}</pre>
        <p className="mt-4 text-sm text-ink-muted">Die vollständige Anleitung steht in der README.</p>
      </div>
    </div>
  )
}
