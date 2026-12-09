-- =====================================================================
-- Family OS – Profile für bereits vorhandene Konten nachtragen
--
-- Für Konten, die angelegt wurden, BEVOR die Tabellen existierten.
-- Kann gefahrlos mehrfach ausgeführt werden.
--   * Gibt es noch keine Familie, wird eine angelegt (Name später in der
--     App unter Verwaltung → Mitglieder änderbar).
--   * Das älteste Konto ohne Profil wird Host, falls die Familie noch keinen hat.
--   * Alle weiteren werden erwachsene Mitglieder.
-- =====================================================================

do $$
declare
  v_family  uuid;
  r         record;
  v_palette text[] := array['#2F5D50','#3F6FB5','#C2577A','#D98E2B','#7A5BB0','#2E8C9A','#B5533F','#5F7F2E'];
  v_color   text;
begin
  if not exists (select 1 from auth.users u where not exists (select 1 from public.profiles p where p.id = u.id)) then
    return;
  end if;

  select f.id into v_family from public.families f order by f.created_at limit 1;
  if v_family is null then
    insert into public.families (name) values ('Unsere Familie') returning id into v_family;
  end if;

  for r in
    select u.id, u.email, u.raw_user_meta_data as meta
    from auth.users u
    where not exists (select 1 from public.profiles p where p.id = u.id)
    order by u.created_at
  loop
    select t.c into v_color from unnest(v_palette) with ordinality as t(c, i)
    where not exists (select 1 from public.profiles p where p.family_id = v_family and p.color = t.c)
    order by t.i limit 1;

    insert into public.profiles (id, family_id, display_name, email, role, member_type, color)
    values (
      r.id, v_family,
      left(coalesce(nullif(trim(r.meta->>'display_name'), ''), initcap(split_part(split_part(r.email, '@', 1), '.', 1))), 60),
      r.email,
      case when exists (select 1 from public.profiles p where p.family_id = v_family and p.role = 'host' and p.is_active)
           then 'member'::public.app_role else 'host'::public.app_role end,
      'adult',
      coalesce(v_color, '#3F6FB5')
    );
  end loop;
end $$;

-- Ausdrückliche Rechte für angemeldete Nutzer (neue Supabase-Projekte vergeben
-- sie nicht mehr automatisch). Was jemand sieht, entscheidet weiterhin RLS.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on public.untis_connections from authenticated;
revoke insert, delete on public.profiles, public.families, public.modules from authenticated;
revoke update on public.modules from authenticated;

-- API-Schema-Cache neu laden, damit die neuen Tabellen sofort erreichbar sind
notify pgrst, 'reload schema';
