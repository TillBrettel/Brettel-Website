-- =====================================================================
-- Family OS – Nur eine Familie, keine Selbstregistrierung
--
-- Konten werden ausschließlich vom Host angelegt:
--   * im Supabase-Dashboard (Authentication → Users → Add user)
--   * oder in der App unter Verwaltung → Mitglieder → Konto anlegen
--
-- Neue Nutzer kommen automatisch in die bestehende Familie (als Mitglied,
-- erwachsen). Rolle, Typ, Name und Farbe passt der Host danach in der App an.
-- Gibt es noch keine Familie, gründet der erste Nutzer sie und wird Host.
--
-- WICHTIG: Zusätzlich im Supabase-Dashboard die Selbstregistrierung abschalten
-- (Authentication → Sign In / Providers → „Allow new users to sign up“ aus).
-- =====================================================================

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_meta     jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_app      jsonb := coalesce(new.raw_app_meta_data, '{}'::jsonb);
  v_family   uuid;
  v_role     public.app_role := 'member';
  v_type     public.member_type := 'adult';
  v_color    text := '#3F6FB5';
  v_name     text := coalesce(nullif(trim(v_meta->>'display_name'), ''), initcap(split_part(split_part(new.email, '@', 1), '.', 1)));
  v_invite   public.invitations;
  v_used     text[];
  v_palette  text[] := array['#2F5D50','#3F6FB5','#C2577A','#D98E2B','#7A5BB0','#2E8C9A','#B5533F','#5F7F2E'];
begin
  if v_app ? 'family_id' then
    -- Serverseitig gesetzt (Seed)
    v_family := (v_app->>'family_id')::uuid;
    v_role   := coalesce((v_app->>'role')::public.app_role, 'member');
    v_type   := coalesce((v_app->>'member_type')::public.member_type, 'adult');
    v_color  := coalesce(v_meta->>'color', v_color);

  elsif nullif(trim(v_meta->>'invite_code'), '') is not null then
    -- Konto über „Konto anlegen“ in der App (Edge Function admin-users)
    select * into v_invite from public.invitations i
    where i.code = upper(trim(v_meta->>'invite_code'))
      and lower(i.email) = lower(new.email)
      and i.accepted_at is null and i.expires_at > now()
    for update;
    if not found then
      raise exception 'Der Einladungscode ist ungültig oder abgelaufen.' using errcode = 'P0001';
    end if;
    v_family := v_invite.family_id;
    v_role   := v_invite.role;
    v_type   := v_invite.member_type;
    v_color  := v_invite.color;
    v_name   := coalesce(nullif(trim(v_meta->>'display_name'), ''), v_invite.display_name);

  else
    -- Im Supabase-Dashboard angelegt: in die bestehende Familie aufnehmen
    select f.id into v_family from public.families f order by f.created_at limit 1;
    if v_family is null then
      insert into public.families (name)
      values (coalesce(nullif(trim(v_meta->>'family_name'), ''), 'Unsere Familie'))
      returning id into v_family;
      v_role  := 'host';
      v_color := '#2F5D50';
    else
      -- erste noch freie Farbe vergeben
      select array_agg(p.color) into v_used from public.profiles p where p.family_id = v_family;
      select t.c into v_color from unnest(v_palette) with ordinality as t(c, i)
      where not (t.c = any (coalesce(v_used, '{}'))) order by t.i limit 1;
      v_color := coalesce(v_color, '#3F6FB5');
    end if;
  end if;

  insert into public.profiles (id, family_id, display_name, email, role, member_type, color)
  values (new.id, v_family, left(v_name, 60), new.email, v_role, v_type, v_color);

  if v_invite.id is not null then
    update public.invitations set accepted_at = now(), accepted_by = new.id where id = v_invite.id;
  end if;

  return new;
end $$;
