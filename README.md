# Family OS

Eine private Familien-Plattform mit eigenem Konto für jedes Mitglied: Kalender, Aufgaben, Einkaufsliste, Essensplaner, Stundenplan (WebUntis), Abwesenheiten, Galerie und Mitgliederprofile. Der Host steuert zentral, welches Modul für wen sichtbar ist.

**Stack:** React 18 · Vite 5 · Tailwind CSS 3 · Supabase (Auth, PostgreSQL, RLS, Realtime, Storage, Edge Functions)

---

## Schnellstart (lokal)

Voraussetzungen: Node 18+, Docker, [Supabase CLI](https://supabase.com/docs/guides/cli)

```bash
npm install
npx supabase start          # startet Postgres, Auth, Realtime, Storage, Studio
npx supabase db reset       # spielt Migrationen + Beispieldaten ein
```

`supabase start` gibt die `API URL` und den `anon key` aus. Lege damit `.env` an:

```bash
cp .env.example .env
# VITE_SUPABASE_URL=http://127.0.0.1:54321
# VITE_SUPABASE_ANON_KEY=<anon key>
```

Edge Functions (Kontoverwaltung, WebUntis) lokal starten:

```bash
cp supabase/functions/.env.example supabase/functions/.env
# UNTIS_ENCRYPTION_KEY mit `openssl rand -base64 32` erzeugen und eintragen
npm run functions:serve
```

Frontend starten:

```bash
npm run dev                 # http://localhost:5173
```

### Testkonten (Passwort `familie123`)

| Konto | Rolle | Typ | Besonderheit |
|---|---|---|---|
| anna@familie.test | Host | Erwachsen | Zugriff auf die Verwaltung |
| thomas@familie.test | Mitglied | Erwachsen | Stundenplan ist für ihn gesperrt (Beispiel für das Berechtigungssystem) |
| lena@familie.test | Mitglied | Kind | Aufgaben zugewiesen, Klassenfahrt eingetragen |
| max@familie.test | Mitglied | Kind | |

Die Beispieldaten sind relativ zum aktuellen Datum, Termine und Essensplan liegen also immer in der laufenden Woche.

---

## Berechtigungssystem

Zwei Ebenen, beide in der Datenbank durchgesetzt:

1. **Global** (`family_modules`): Der Host schaltet ein Modul für die ganze Familie an oder aus.
2. **Individuell** (`member_module_access`): Der Host sperrt ein Modul für einzelne Personen. Kein Eintrag bedeutet freigegeben.

```
Zugriff = Modul global aktiv  UND  keine individuelle Sperre
```

Die globale Aktivierung ist Voraussetzung: Eine individuelle Freigabe bei global deaktiviertem Modul hat keine Wirkung. Das Kernmodul „Übersicht“ ist immer aktiv.

**Durchsetzung**

- **Datenbank:** Jede RLS-Policy prüft `family_id = current_family_id()` und `has_module('<modul>')`. Sperrt der Host ein Modul, liefert die Datenbank keine Zeilen mehr, auch bei direkten API-Aufrufen.
- **Frontend:** `get_my_modules()` liefert die effektiven Rechte. Navigation, Routen (`RequireModule`) und Dashboard-Widgets blenden gesperrte Module aus. Änderungen des Hosts kommen per Realtime sofort an.

**Weitere Regeln (alle per Trigger/RLS abgesichert)**

- Nur Hosts ändern Rollen, Mitgliedstyp und Kontostatus. Die Familie behält immer mindestens einen aktiven Host.
- Aufgaben: Zugewiesene dürfen **nur** den Status ändern; Titel, Priorität usw. nur Ersteller oder Host.
- Abwesenheiten: Einträge für sich selbst; Erwachsene auch für Kinder; Hosts für alle.
- Private Termine sieht nur die Person, die sie angelegt hat.
- Storage-Pfade beginnen mit der `family_id`. Uploads in fremde Familienordner werden abgelehnt.
- Deaktivierte Konten können sich anmelden, sehen aber keine Daten.

**Konten anlegen – nur für die eigene Familie**

Es gibt keine Selbstregistrierung. Zugang hat nur, wen der Host anlegt:

- *Supabase-Dashboard:* Authentication → Users → **Add user → Create new user** (E-Mail, Passwort, „Auto Confirm User“ an). Das Konto landet automatisch als erwachsenes Mitglied in der Familie; Name, Rolle und Typ passt der Host danach in der App unter Verwaltung → Mitglieder an.
- *In der App:* Verwaltung → Mitglieder → **Konto anlegen** (Edge Function `admin-users`).

Der allererste Nutzer einer leeren Datenbank gründet die Familie und wird Host.

**Pflicht im Dashboard:** Authentication → Sign In / Providers → **„Allow new users to sign up“ ausschalten.** Erst damit ist die Registrierung auch serverseitig gesperrt – das Entfernen des Formulars allein reicht nicht.

---

## Projektstruktur

```
supabase/
  migrations/
    …_core_schema.sql      Familien, Profile, Rollen, Module, Berechtigungen, Auth-Trigger
    …_modules.sql          Tabellen + RLS aller Module, Storage, Realtime, Funktionen
  seed.sql                 Beispielfamilie
  functions/
    _shared/common.ts      CORS, Clients, Aufrufer-Prüfung
    admin-users/           Konten anlegen, Passwort setzen, löschen (nur Host)
    untis/                 WebUntis verbinden/abrufen, Passwort AES-GCM-verschlüsselt
  tests/                   RLS-Szenariotests (ohne Docker lauffähig)
src/
  lib/                     Supabase-Client, Modul-Registry, Fehlertexte, Hilfsfunktionen
  context/                 Auth, Berechtigungen, Mitglieder, Toasts
  hooks/useRealtimeQuery   Laden + Realtime-Abo + Neuladen
  components/ui            Button, Input, Modal, Avatar, Toggle, CheckCircle …
  components/layout        Sidebar-Layout, Guards
  modules/<modul>/         Jedes Modul eigenständig (Seite + API + Komponenten)
  pages/                   Login, Registrierung, Verwaltung, Profil
```

### Neues Modul hinzufügen

1. Zeile in `public.modules` einfügen (neue Migration). Ein Trigger aktiviert das Modul automatisch für alle Familien.
2. Tabellen mit `family_id` anlegen und RLS-Policies mit `has_module('<key>')` schreiben.
3. Ordner `src/modules/<key>/` anlegen und in `src/lib/modules.js` registrieren.
4. Optional: Widget in `src/modules/dashboard/widgets/index.jsx` ergänzen.

---

## Realtime

Diese Tabellen sind in der `supabase_realtime`-Publication: Einkaufsliste, Aufgaben (+ Zuweisungen), Termine, Abwesenheiten, Essensplan, Modulfreigaben, Profile, Medien. Das Frontend abonniert gefiltert nach `family_id`; RLS gilt auch für Realtime-Events.

## WebUntis

- Zugangsdaten werden in der Edge Function mit AES-GCM verschlüsselt (`UNTIS_ENCRYPTION_KEY`) und liegen in `untis_connections`. Diese Tabelle hat keine Client-Policies, das Frontend kann sie nicht lesen.
- Verbinden dürfen die Person selbst, Hosts und Erwachsene für Kinder. Lesen darf jedes Familienmitglied mit Zugriff auf das Modul.
- Ohne Verbindung zeigt das Modul eine Beispielwoche.
- **Einschränkung:** Die Anbindung nutzt die WebUntis-JSON-RPC-API mit Benutzername und Passwort. Schulen, die nur Single-Sign-on (z. B. Microsoft) oder Zwei-Faktor-Anmeldung erlauben, unterstützen das nicht. Dafür bräuchte es einen Login per WebUntis-App-Schlüssel (Secret/OTP), der sich in `functions/untis` ergänzen lässt.

## Deployment (Supabase Cloud)

```bash
npx supabase link --project-ref <ref>
npx supabase db push                         # Migrationen (ohne seed.sql)
npx supabase secrets set UNTIS_ENCRYPTION_KEY=$(openssl rand -base64 32) ALLOWED_ORIGIN=https://deine-domain.de
npx supabase functions deploy admin-users
npx supabase functions deploy untis
npm run build                                # dist/ auf Vercel, Netlify o. Ä. hosten
```

Im Supabase-Dashboard unter Authentication: Site URL setzen und E-Mail-Bestätigung nach Bedarf aktivieren. Wer keine fremden Familien-Registrierungen möchte, deaktiviert dort „Allow new users to sign up“ und legt Konten nur noch über die Verwaltung an.

## Tests

```bash
DB_URL=postgres://postgres@localhost:5432/postgres ./supabase/tests/run.sh
```

Spielt Schema und Seed in eine frische Datenbank ein und prüft 31 Berechtigungsszenarien, darunter: Rollen-Eskalation, globale vs. individuelle Freigabe, Kernmodule, private Termine, Aufgaben-Statusregeln, Einladungscodes, Familientrennung und Storage-Ordner.
