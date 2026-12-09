// Übersetzt technische Fehler in klare Hinweise für Nutzer.
export function errorMessage(error) {
  if (!error) return ''
  const msg = error.message ?? String(error)
  const code = error.code

  if (/Invalid login credentials/i.test(msg)) return 'E-Mail oder Passwort ist falsch.'
  if (/Email not confirmed/i.test(msg)) return 'Bitte bestätige zuerst deine E-Mail-Adresse.'
  if (/User already registered/i.test(msg)) return 'Für diese E-Mail-Adresse gibt es bereits ein Konto.'
  if (/Password should be at least/i.test(msg)) return 'Das Passwort braucht mindestens 8 Zeichen.'
  if (/Database error saving new user/i.test(msg))
    return 'Konto konnte nicht angelegt werden. Prüfe den Einladungscode und die E-Mail-Adresse.'
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg))
    return 'Keine Verbindung zum Server. Prüfe deine Internetverbindung.'
  if (/JWT expired/i.test(msg)) return 'Deine Sitzung ist abgelaufen. Bitte melde dich neu an.'

  if (code === '42501' || /row-level security/i.test(msg))
    return msg && !/row-level security|permission denied/i.test(msg) ? msg : 'Dafür fehlt dir die Berechtigung.'
  if (code === '23505') return 'Diesen Eintrag gibt es schon.'
  if (code === '23514') return 'Einige Angaben sind ungültig. Bitte prüfe die Eingaben.'
  if (code === 'P0001') return msg
  if (code === 'PGRST116') return 'Der Eintrag wurde nicht gefunden.'

  return msg || 'Etwas ist schiefgelaufen. Bitte versuche es erneut.'
}

/** Wirft den Supabase-Fehler weiter, damit Aufrufer try/catch nutzen können. */
export function unwrap({ data, error }) {
  if (error) throw error
  return data
}
