-- =====================================================================
-- Family OS – Beispieldaten für die lokale Entwicklung
-- Alle Passwörter: familie123
--   anna@familie.test   (Host, erwachsen)
--   thomas@familie.test (Mitglied, erwachsen)
--   lena@familie.test   (Mitglied, Kind)
--   max@familie.test    (Mitglied, Kind)
-- Datumswerte sind relativ zu heute, damit alles „lebendig“ aussieht.
-- =====================================================================

insert into public.families (id, name) values
  ('f0000000-0000-4000-8000-000000000001', 'Familie Becker');

-- Auth-Nutzer (der Trigger handle_new_user legt die Profile an)
with u(id, email, name, role, mtype, color) as (values
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'anna@familie.test',   'Anna',   'host',   'adult', '#2F5D50'),
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'thomas@familie.test', 'Thomas', 'member', 'adult', '#3F6FB5'),
  ('a0000000-0000-4000-8000-000000000003'::uuid, 'lena@familie.test',   'Lena',   'member', 'child', '#C2577A'),
  ('a0000000-0000-4000-8000-000000000004'::uuid, 'max@familie.test',    'Max',    'member', 'child', '#D98E2B')
)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
       extensions.crypt('familie123', extensions.gen_salt('bf')), now(),
       jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'),
                          'family_id', 'f0000000-0000-4000-8000-000000000001',
                          'role', u.role, 'member_type', u.mtype),
       jsonb_build_object('display_name', u.name, 'color', u.color),
       now(), now(), '', '', '', ''
from u;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.email like '%@familie.test';

update public.profiles set birthday = date '1984-05-14', bio = 'Plant gern voraus. Hat immer Pflaster dabei.'
  where id = 'a0000000-0000-4000-8000-000000000001';
update public.profiles set birthday = date '1982-11-02', bio = 'Zuständig für Grill und Fahrradreparaturen.'
  where id = 'a0000000-0000-4000-8000-000000000002';
update public.profiles set birthday = (current_date - interval '14 years' + interval '9 days')::date, bio = '8b, Volleyball, Zeichnen.'
  where id = 'a0000000-0000-4000-8000-000000000003';
update public.profiles set birthday = date '2016-03-21', bio = '4a, Fußball und Lego.'
  where id = 'a0000000-0000-4000-8000-000000000004';

-- Beispiel für das Berechtigungssystem:
-- Stundenplan für Erwachsene gesperrt, Kinder behalten Zugriff.
insert into public.member_module_access (profile_id, module_key, allowed) values
  ('a0000000-0000-4000-8000-000000000002', 'timetable', false);

-- Termine
insert into public.events (family_id, created_by, title, description, location, start_at, end_at, all_day, visibility) values
  ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Elternabend 8b', 'Thema: Klassenfahrt im Frühjahr', 'Gesamtschule, Raum 204',
    current_date + time '19:00', current_date + time '20:30', false, 'family'),
  ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000003', 'Volleyball-Training', null, 'Sporthalle Nord',
    current_date + 1 + time '16:30', current_date + 1 + time '18:00', false, 'family'),
  ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002', 'Zahnarzt Max', 'Kontrolle, Bonusheft mitnehmen', 'Praxis Dr. Yilmaz',
    current_date + 2 + time '08:15', current_date + 2 + time '09:00', false, 'family'),
  ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Geburtstag Oma Ingrid', 'Kuchen mitbringen', 'Lüneburg',
    current_date + 5, current_date + 5 + time '23:59', true, 'family'),
  ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004', 'Fußballturnier', null, 'Sportpark Ost',
    current_date + 6 + time '10:00', current_date + 6 + time '14:00', false, 'family'),
  ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Jahresgespräch', 'Nur für mich sichtbar', null,
    current_date + 3 + time '14:00', current_date + 3 + time '15:00', false, 'private'),
  ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002', 'Reifenwechsel', null, 'Werkstatt Krüger',
    current_date - 3 + time '07:30', current_date - 3 + time '08:30', false, 'family');

-- Abwesenheiten
insert into public.absences (family_id, profile_id, created_by, type, title, start_date, end_date, note) values
  ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000002',
    'business', 'Messe in München', current_date + 8, current_date + 10, 'Hotel nahe Messe Riem'),
  ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001',
    'school', 'Klassenfahrt Harz', current_date + 14, current_date + 18, 'Packliste kommt per Mail'),
  ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
    'trip', 'Wochenende bei Jana', current_date - 1, current_date + 1, null),
  ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
    'vacation', 'Sommerurlaub Ostsee', current_date + 40, current_date + 54, 'Ferienwohnung in Zingst');

-- Aufgaben
with t(id, by, title, descr, prio, due, status) as (values
  ('b0000000-0000-4000-8000-000000000001'::uuid, 'a0000000-0000-4000-8000-000000000001'::uuid, 'Müll rausbringen', 'Gelbe Tonne steht morgen an', 'high'::public.task_priority, current_date + time '20:00', 'open'::public.task_status),
  ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'Zimmer aufräumen', null, 'medium', current_date + 1 + time '18:00', 'open'),
  ('b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000002', 'Steuererklärung abschicken', 'Belege liegen im Ordner im Arbeitszimmer', 'urgent', current_date - 1 + time '23:00', 'open'),
  ('b0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000001', 'Anmeldung Klassenfahrt unterschreiben', null, 'high', current_date + 3 + time '08:00', 'open'),
  ('b0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000002', 'Fahrradschlauch flicken', 'Hinterrad von Max', 'low', current_date + 5 + time '12:00', 'open'),
  ('b0000000-0000-4000-8000-000000000006', 'a0000000-0000-4000-8000-000000000001', 'Spülmaschine ausräumen', null, 'medium', current_date - 1 + time '19:00', 'done')
)
insert into public.tasks (id, family_id, created_by, title, description, priority, due_at, status, completed_at, completed_by)
select t.id, 'f0000000-0000-4000-8000-000000000001', t.by, t.title, t.descr, t.prio, t.due, t.status,
       case when t.status = 'done' then now() - interval '20 hours' end,
       case when t.status = 'done' then 'a0000000-0000-4000-8000-000000000004'::uuid end
from t;

insert into public.task_assignees (task_id, profile_id, family_id) values
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000003', 'f0000000-0000-4000-8000-000000000001'),
  ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000003', 'f0000000-0000-4000-8000-000000000001'),
  ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000004', 'f0000000-0000-4000-8000-000000000001'),
  ('b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000002', 'f0000000-0000-4000-8000-000000000001'),
  ('b0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001'),
  ('b0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000002', 'f0000000-0000-4000-8000-000000000001'),
  ('b0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000002', 'f0000000-0000-4000-8000-000000000001'),
  ('b0000000-0000-4000-8000-000000000006', 'a0000000-0000-4000-8000-000000000004', 'f0000000-0000-4000-8000-000000000001');

-- Rezepte
insert into public.recipes (id, family_id, created_by, title, description, instructions, servings, prep_minutes) values
  ('c0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   'Spaghetti Bolognese', 'Der Klassiker, den alle mögen.',
   E'Zwiebel und Karotte fein würfeln und anschwitzen.\nHackfleisch krümelig anbraten.\nTomaten dazugeben, 30 Minuten köcheln lassen.\nMit Salz, Pfeffer und Oregano abschmecken, mit Spaghetti servieren.', 4, 45),
  ('c0000000-0000-4000-8000-000000000002', 'f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002',
   'Ofengemüse mit Feta', 'Schnell, bunt, vegetarisch.',
   E'Gemüse in Stücke schneiden, mit Öl und Gewürzen mischen.\nBei 200 °C 25 Minuten backen.\nFeta darüberbröseln und 5 Minuten weiterbacken.', 4, 35),
  ('c0000000-0000-4000-8000-000000000003', 'f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   'Overnight Oats', 'Frühstück zum Vorbereiten.',
   E'Haferflocken mit Milch und Joghurt verrühren.\nÜber Nacht in den Kühlschrank stellen.\nMorgens mit Beeren toppen.', 2, 5),
  ('c0000000-0000-4000-8000-000000000004', 'f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000003',
   'Pfannkuchen', 'Sonntagsfrühstück.',
   E'Mehl, Eier, Milch und Prise Salz glatt rühren.\n10 Minuten quellen lassen.\nIn Butter goldbraun ausbacken.', 4, 25);

insert into public.recipe_ingredients (recipe_id, family_id, name, quantity, unit, sort_order) values
  ('c0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', 'Spaghetti', 500, 'g', 1),
  ('c0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', 'Rinderhack', 400, 'g', 2),
  ('c0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', 'Gehackte Tomaten', 2, 'Dose', 3),
  ('c0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', 'Zwiebel', 1, 'Stück', 4),
  ('c0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', 'Karotte', 1, 'Stück', 5),
  ('c0000000-0000-4000-8000-000000000002', 'f0000000-0000-4000-8000-000000000001', 'Paprika', 2, 'Stück', 1),
  ('c0000000-0000-4000-8000-000000000002', 'f0000000-0000-4000-8000-000000000001', 'Zucchini', 1, 'Stück', 2),
  ('c0000000-0000-4000-8000-000000000002', 'f0000000-0000-4000-8000-000000000001', 'Süßkartoffel', 2, 'Stück', 3),
  ('c0000000-0000-4000-8000-000000000002', 'f0000000-0000-4000-8000-000000000001', 'Feta', 200, 'g', 4),
  ('c0000000-0000-4000-8000-000000000003', 'f0000000-0000-4000-8000-000000000001', 'Haferflocken', 100, 'g', 1),
  ('c0000000-0000-4000-8000-000000000003', 'f0000000-0000-4000-8000-000000000001', 'Joghurt', 150, 'g', 2),
  ('c0000000-0000-4000-8000-000000000003', 'f0000000-0000-4000-8000-000000000001', 'Heidelbeeren', 125, 'g', 3),
  ('c0000000-0000-4000-8000-000000000004', 'f0000000-0000-4000-8000-000000000001', 'Mehl', 250, 'g', 1),
  ('c0000000-0000-4000-8000-000000000004', 'f0000000-0000-4000-8000-000000000001', 'Eier', 3, 'Stück', 2),
  ('c0000000-0000-4000-8000-000000000004', 'f0000000-0000-4000-8000-000000000001', 'Milch', 500, 'ml', 3);

-- Essensplan für die aktuelle Woche (Montag = Wochenstart)
with wk as (select date_trunc('week', current_date)::date as mon)
insert into public.meal_plan_entries (family_id, plan_date, meal_type, recipe_id, title, note, created_by)
select 'f0000000-0000-4000-8000-000000000001', wk.mon + d, m::public.meal_type, r, t, n, 'a0000000-0000-4000-8000-000000000001'
from wk, (values
  (0, 'dinner',    'c0000000-0000-4000-8000-000000000001'::uuid, null, null),
  (1, 'breakfast', 'c0000000-0000-4000-8000-000000000003'::uuid, null, null),
  (1, 'dinner',    'c0000000-0000-4000-8000-000000000002'::uuid, null, 'Doppelte Menge, Rest für Mittwoch'),
  (2, 'lunch',     null, 'Reste vom Ofengemüse', null),
  (3, 'dinner',    null, 'Pizza-Abend', 'Thomas macht den Teig'),
  (4, 'dinner',    null, 'Fischstäbchen mit Kartoffelbrei', null),
  (5, 'breakfast', 'c0000000-0000-4000-8000-000000000004'::uuid, null, null),
  (6, 'lunch',     null, 'Bei Oma Ingrid', null)
) as v(d, m, r, t, n);

-- Einkaufsliste
insert into public.shopping_items (family_id, name, quantity, unit, category, checked, added_by) values
  ('f0000000-0000-4000-8000-000000000001', 'Vollmilch',       2,    'l',     'Kühlregal', false, 'a0000000-0000-4000-8000-000000000001'),
  ('f0000000-0000-4000-8000-000000000001', 'Bananen',         6,    'Stück', 'Obst & Gemüse', false, 'a0000000-0000-4000-8000-000000000004'),
  ('f0000000-0000-4000-8000-000000000001', 'Äpfel',           1,    'kg',    'Obst & Gemüse', false, 'a0000000-0000-4000-8000-000000000001'),
  ('f0000000-0000-4000-8000-000000000001', 'Vollkornbrot',    1,    null,    'Backwaren', false, 'a0000000-0000-4000-8000-000000000002'),
  ('f0000000-0000-4000-8000-000000000001', 'Spülmaschinentabs', null, null,  'Haushalt', false, 'a0000000-0000-4000-8000-000000000002'),
  ('f0000000-0000-4000-8000-000000000001', 'Gouda in Scheiben', 200, 'g',    'Kühlregal', true,  'a0000000-0000-4000-8000-000000000003'),
  ('f0000000-0000-4000-8000-000000000001', 'Kaffeebohnen',    500,  'g',     'Vorrat', false, 'a0000000-0000-4000-8000-000000000001');

-- Galerie (Album ohne Dateien – Uploads erfolgen über die App)
insert into public.albums (family_id, title, description, created_by) values
  ('f0000000-0000-4000-8000-000000000001', 'Herbstferien 2026', 'Wandern im Elbsandsteingebirge', 'a0000000-0000-4000-8000-000000000001'),
  ('f0000000-0000-4000-8000-000000000001', 'Alltag', null, 'a0000000-0000-4000-8000-000000000002');

-- Dashboard-Layout für Anna
insert into public.dashboard_layouts (profile_id, widgets) values
  ('a0000000-0000-4000-8000-000000000001',
   '[{"key":"today","size":"wide","visible":true},{"key":"tasks","size":"normal","visible":true},
     {"key":"shopping","size":"normal","visible":true},{"key":"meals","size":"normal","visible":true},
     {"key":"absences","size":"normal","visible":true},{"key":"family","size":"normal","visible":true},
     {"key":"gallery","size":"wide","visible":true},{"key":"timetable","size":"normal","visible":false}]');
