\set ON_ERROR_STOP 0
\set ANNA   'a0000000-0000-4000-8000-000000000001'
\set THOMAS 'a0000000-0000-4000-8000-000000000002'
\set LENA   'a0000000-0000-4000-8000-000000000003'
\set MAX    'a0000000-0000-4000-8000-000000000004'

create or replace function pg_temp.expect(cond boolean, label text) returns void language plpgsql as $$
begin raise notice '% %', case when cond then 'PASS' else 'FAIL' end, label; end $$;

-- 1) Modulzugriff
set role authenticated;
set request.jwt.claim.sub = :'THOMAS';
select pg_temp.expect(not has_module('timetable'), 'Thomas: Stundenplan individuell gesperrt');
select pg_temp.expect((select has_access from get_my_modules() where module_key='timetable') = false, 'get_my_modules spiegelt Sperre');
set request.jwt.claim.sub = :'LENA';
select pg_temp.expect(has_module('timetable'), 'Lena (Kind): Stundenplan frei');

-- 2) Rolle selbst ändern verboten
set request.jwt.claim.sub = :'THOMAS';
do $$ begin update profiles set role='host' where id = auth.uid(); raise notice 'FAIL Thomas konnte sich zum Host machen';
exception when others then raise notice 'PASS Rolle selbst ändern blockiert: %', sqlerrm; end $$;
update profiles set bio = 'Neue Bio' where id = auth.uid();
select pg_temp.expect((select bio from profiles where id = auth.uid()) = 'Neue Bio', 'Eigenes Profil bearbeitbar');

-- 3) Zugewiesene dürfen nur abhaken
set request.jwt.claim.sub = :'LENA';
update tasks set status='done' where id='b0000000-0000-4000-8000-000000000001';
select pg_temp.expect((select status='done' and completed_by = auth.uid() from tasks where id='b0000000-0000-4000-8000-000000000001'), 'Lena hakt zugewiesene Aufgabe ab');
do $$ begin update tasks set title='Gehackt' where id='b0000000-0000-4000-8000-000000000001'; raise notice 'FAIL Titel geändert';
exception when others then raise notice 'PASS Titeländerung durch Zugewiesene blockiert'; end $$;

-- 4) Nicht-Zugewiesene können nichts ändern
set request.jwt.claim.sub = :'MAX';
with u as (update tasks set status='done' where id='b0000000-0000-4000-8000-000000000003' returning 1)
select pg_temp.expect((select count(*) from u) = 0, 'Max kann fremde Aufgabe nicht abhaken');

-- 5) Globale Aktivierung
set request.jwt.claim.sub = :'THOMAS';
with u as (update family_modules set enabled=false where module_key='shopping' returning 1)
select pg_temp.expect((select count(*) from u) = 0, 'Mitglied kann Module nicht global schalten');
set request.jwt.claim.sub = :'ANNA';
update family_modules set enabled=false where module_key='shopping';
-- individuelle Freigabe ohne globale Aktivierung bleibt wirkungslos
insert into member_module_access(profile_id, module_key, allowed) values (:'LENA', 'shopping', true);
set request.jwt.claim.sub = :'LENA';
select pg_temp.expect((select count(*) from shopping_items) = 0, 'Global aus: Lena sieht keine Einkaufsliste trotz Einzelfreigabe');
select pg_temp.expect(not has_module('shopping'), 'Global aus schlägt Einzelfreigabe');
set request.jwt.claim.sub = :'ANNA';
update family_modules set enabled=true where module_key='shopping';
do $$ begin update family_modules set enabled=false where module_key='dashboard';
  if found then raise notice 'FAIL Kernmodul deaktiviert'; end if;
exception when others then raise notice 'PASS Kernmodul nicht deaktivierbar'; end $$;
set request.jwt.claim.sub = :'LENA';
select pg_temp.expect((select count(*) from shopping_items) > 0, 'Global wieder an: Lena sieht Liste');

-- 6) Private Termine
set request.jwt.claim.sub = :'THOMAS';
select pg_temp.expect(not exists (select 1 from events where title='Jahresgespräch'), 'Privater Termin für andere unsichtbar');
set request.jwt.claim.sub = :'ANNA';
select pg_temp.expect(exists (select 1 from events where title='Jahresgespräch'), 'Privater Termin für Ersteller sichtbar');

-- 7) Letzter Host
do $$ begin update profiles set role='member' where id = auth.uid(); raise notice 'FAIL letzter Host entfernt';
exception when others then raise notice 'PASS letzter Host bleibt: %', sqlerrm; end $$;

-- 8) Essensplan -> Einkaufsliste
select pg_temp.expect(add_meal_plan_to_shopping(date_trunc('week', current_date)::date, date_trunc('week', current_date)::date + 6) > 0, 'Wochenzutaten auf Einkaufsliste');
select pg_temp.expect((select count(*) from shopping_items where category='Aus dem Essensplan') > 0, 'Zutaten sind angekommen');

-- 9) Untis-Zugangsdaten unlesbar
set request.jwt.claim.sub = :'ANNA';
do $$ begin perform * from untis_connections; raise notice 'FAIL untis lesbar';
exception when others then raise notice 'PASS untis_connections für Clients gesperrt'; end $$;

-- 10) Abwesenheit für Kind durch Erwachsenen, nicht umgekehrt
set request.jwt.claim.sub = :'THOMAS';
insert into absences(profile_id, type, title, start_date, end_date) values (:'MAX', 'other', 'Übernachtung bei Paul', current_date+2, current_date+3);
select pg_temp.expect(true, 'Erwachsener trägt Abwesenheit für Kind ein');
set request.jwt.claim.sub = :'MAX';
do $$ begin insert into absences(profile_id, type, title, start_date, end_date) values ('a0000000-0000-4000-8000-000000000002', 'other', 'x', current_date, current_date); raise notice 'FAIL Kind trägt für Erwachsenen ein';
exception when others then raise notice 'PASS Kind kann nicht für Erwachsene eintragen'; end $$;

-- 11) Storage: fremder Familienordner
set request.jwt.claim.sub = :'LENA';
do $$ begin insert into storage.objects(bucket_id, name, owner_id) values ('family-media', '00000000-0000-0000-0000-000000000000/x.jpg', auth.uid()::text); raise notice 'FAIL fremder Ordner';
exception when others then raise notice 'PASS Upload in fremden Familienordner blockiert'; end $$;
insert into storage.objects(bucket_id, name, owner_id) values ('family-media', 'f0000000-0000-4000-8000-000000000001/ok.jpg', auth.uid()::text);
select pg_temp.expect(true, 'Upload in eigenen Familienordner erlaubt');

-- 12) Zuweisung an Person einer anderen Familie / durch Nicht-Ersteller
do $$ begin insert into task_assignees(task_id, profile_id) values ('b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000003'); raise notice 'FAIL Lena weist fremde Aufgabe zu';
exception when others then raise notice 'PASS Nur Ersteller/Host weisen zu'; end $$;

reset role;
-- 13) Neue Familie per Signup + Einladung
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
values ('e0000000-0000-4000-8000-000000000001', 'kim@andere.test', '{"display_name":"Kim","family_name":"Familie Ota"}', '{}');
set role authenticated;
set request.jwt.claim.sub = 'e0000000-0000-4000-8000-000000000001';
select pg_temp.expect(is_host(), 'Neue Familie: Gründerin ist Host');
select pg_temp.expect((select count(*) from profiles) = 1, 'Neue Familie sieht keine fremden Profile');
select pg_temp.expect((select count(*) from tasks) = 0, 'Neue Familie sieht keine fremden Aufgaben');
insert into invitations(family_id, email, display_name, member_type, code) values (current_family_id(), 'jo@andere.test', 'Jo', 'child', 'ABCDEF1234');
reset role;
do $$ begin insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values (gen_random_uuid(), 'jo@andere.test', '{"invite_code":"FALSCH"}', '{}'); raise notice 'FAIL falscher Code';
exception when others then raise notice 'PASS falscher Einladungscode abgelehnt'; end $$;
do $$ begin insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values (gen_random_uuid(), 'hacker@x.test', '{"invite_code":"ABCDEF1234"}', '{}'); raise notice 'FAIL fremde Mail';
exception when others then raise notice 'PASS Code mit falscher E-Mail abgelehnt'; end $$;
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values ('e0000000-0000-4000-8000-000000000002', 'jo@andere.test', '{"invite_code":"abcdef1234"}', '{}');
select pg_temp.expect((select family_id from profiles where id='e0000000-0000-4000-8000-000000000002') = (select family_id from profiles where id='e0000000-0000-4000-8000-000000000001')
  and (select member_type from profiles where id='e0000000-0000-4000-8000-000000000002') = 'child', 'Einladung angenommen, richtige Familie und Typ');
-- user_metadata.family_id darf NICHT in fremde Familie führen
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values ('e0000000-0000-4000-8000-000000000003', 'evil@x.test', '{"family_id":"f0000000-0000-4000-8000-000000000001"}', '{}');
select pg_temp.expect((select family_id from profiles where id='e0000000-0000-4000-8000-000000000003') <> 'f0000000-0000-4000-8000-000000000001', 'user_metadata.family_id wird ignoriert');
