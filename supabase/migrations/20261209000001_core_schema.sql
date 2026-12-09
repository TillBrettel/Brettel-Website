-- =====================================================================
-- Family OS – Kernschema: Familien, Profile, Rollen, Module, Berechtigungen
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------
create type public.app_role        as enum ('host', 'member');
create type public.member_type     as enum ('adult', 'child');
create type public.task_priority   as enum ('low', 'medium', 'high', 'urgent');
create type public.task_status     as enum ('open', 'done');
create type public.event_visibility as enum ('family', 'private');
create type public.absence_type    as enum ('vacation', 'trip', 'business', 'school', 'sick', 'other');
create type public.meal_type       as enum ('breakfast', 'lunch', 'dinner');
create type public.media_type      as enum ('image', 'video');

-- ---------------------------------------------------------------------
-- Generische Hilfsfunktion: updated_at pflegen
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Familien & Profile
-- ---------------------------------------------------------------------
create table public.families (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(trim(name)) between 1 and 80),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  family_id    uuid not null references public.families (id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 60),
  email        text,
  role         public.app_role not null default 'member',
  member_type  public.member_type not null default 'adult',
  color        text not null default '#2F5D50' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  avatar_path  text,
  birthday     date,
  bio          text check (char_length(bio) <= 280),
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index profiles_family_idx on public.profiles (family_id);

-- ---------------------------------------------------------------------
-- Module & Berechtigungen
-- ---------------------------------------------------------------------
create table public.modules (
  key         text primary key,
  name        text not null,
  description text not null default '',
  sort_order  int  not null default 100,
  is_core     boolean not null default false  -- Kernmodule können nicht deaktiviert werden
);

insert into public.modules (key, name, description, sort_order, is_core) values
  ('dashboard', 'Übersicht',       'Persönliche Startseite mit Widgets', 10, true),
  ('calendar',  'Kalender',        'Gemeinsame und persönliche Termine', 20, false),
  ('tasks',     'Aufgaben',        'Aufgaben verteilen, priorisieren und abhaken', 30, false),
  ('shopping',  'Einkaufsliste',   'Gemeinsame Liste in Echtzeit', 40, false),
  ('meals',     'Essensplaner',    'Wochenplan und Rezepte', 50, false),
  ('timetable', 'Stundenplan',     'Stundenplan aus WebUntis', 60, false),
  ('absences',  'Abwesenheiten',   'Urlaube, Reisen und Termine außer Haus', 70, false),
  ('gallery',   'Galerie',         'Gemeinsame Fotos und Videos', 80, false),
  ('members',   'Familie',         'Profile und Mitgliederübersicht', 90, false);

-- Globale Aktivierung pro Familie
create table public.family_modules (
  family_id   uuid not null references public.families (id) on delete cascade,
  module_key  text not null references public.modules (key) on delete cascade,
  enabled     boolean not null default true,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references public.profiles (id) on delete set null,
  primary key (family_id, module_key)
);

-- Individuelle Freigabe/Sperre pro Mitglied (kein Eintrag = freigegeben)
create table public.member_module_access (
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  module_key  text not null references public.modules (key) on delete cascade,
  allowed     boolean not null,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references public.profiles (id) on delete set null,
  primary key (profile_id, module_key)
);

-- Einladungen (Code + E-Mail), nur für Hosts sichtbar
create table public.invitations (
  id           uuid primary key default gen_random_uuid(),
  family_id    uuid not null references public.families (id) on delete cascade,
  email        text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  display_name text not null check (char_length(trim(display_name)) between 1 and 60),
  role         public.app_role not null default 'member',
  member_type  public.member_type not null default 'adult',
  color        text not null default '#5B7DB1' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  code         text not null unique default upper(encode(extensions.gen_random_bytes(5), 'hex')),
  expires_at   timestamptz not null default now() + interval '14 days',
  accepted_at  timestamptz,
  accepted_by  uuid references public.profiles (id) on delete set null,
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now()
);
create index invitations_family_idx on public.invitations (family_id);

-- Persönliches Dashboard-Layout
create table public.dashboard_layouts (
  profile_id  uuid primary key references public.profiles (id) on delete cascade,
  widgets     jsonb not null default '[]'::jsonb check (jsonb_typeof(widgets) = 'array'),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Sicherheitsfunktionen (SECURITY DEFINER, umgehen RLS gezielt)
-- ---------------------------------------------------------------------
create or replace function public.current_family_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select p.family_id from public.profiles p
  where p.id = auth.uid() and p.is_active
$$;

create or replace function public.is_host()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_active and p.role = 'host'
  )
$$;

create or replace function public.is_adult()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_active and p.member_type = 'adult'
  )
$$;

-- Darf der aktuelle Nutzer Daten im Namen eines anderen Profils pflegen?
-- (selbst, Host, oder Erwachsener für ein Kind derselben Familie)
create or replace function public.can_manage_profile(p_profile uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.profiles me
    join public.profiles t on t.family_id = me.family_id
    where me.id = auth.uid() and me.is_active and t.id = p_profile
      and (t.id = me.id or me.role = 'host'
           or (me.member_type = 'adult' and t.member_type = 'child'))
  )
$$;

-- Kernregel des Berechtigungssystems:
--   Zugriff = Modul global aktiv  UND  keine individuelle Sperre
--   Kernmodule sind für alle aktiven Mitglieder immer verfügbar.
create or replace function public.profile_has_module(p_profile uuid, p_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.profiles p
    join public.modules m on m.key = p_key
    left join public.family_modules fm
           on fm.family_id = p.family_id and fm.module_key = m.key
    left join public.member_module_access a
           on a.profile_id = p.id and a.module_key = m.key
    where p.id = p_profile and p.is_active
      and (m.is_core or (coalesce(fm.enabled, false) and coalesce(a.allowed, true)))
  )
$$;

create or replace function public.has_module(p_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.profile_has_module(auth.uid(), p_key)
$$;

-- Für das Frontend: alle Module mit Status für den eingeloggten Nutzer
create or replace function public.get_my_modules()
returns table (module_key text, name text, description text, sort_order int, is_core boolean,
               global_enabled boolean, individually_allowed boolean, has_access boolean)
language sql stable security definer set search_path = '' as $$
  select m.key, m.name, m.description, m.sort_order, m.is_core,
         m.is_core or coalesce(fm.enabled, false),
         coalesce(a.allowed, true),
         public.profile_has_module(p.id, m.key)
  from public.profiles p
  cross join public.modules m
  left join public.family_modules fm on fm.family_id = p.family_id and fm.module_key = m.key
  left join public.member_module_access a on a.profile_id = p.id and a.module_key = m.key
  where p.id = auth.uid() and p.is_active
  order by m.sort_order
$$;

-- ---------------------------------------------------------------------
-- Trigger: neue Familie bekommt alle Module (aktiv)
-- ---------------------------------------------------------------------
create or replace function public.seed_family_modules()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.family_modules (family_id, module_key, enabled)
  select new.id, m.key, true from public.modules m
  on conflict do nothing;
  return new;
end $$;

create trigger families_seed_modules
  after insert on public.families
  for each row execute function public.seed_family_modules();

create or replace function public.propagate_new_module()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.family_modules (family_id, module_key, enabled)
  select f.id, new.key, true from public.families f
  on conflict do nothing;
  return new;
end $$;

create trigger modules_propagate
  after insert on public.modules
  for each row execute function public.propagate_new_module();

-- ---------------------------------------------------------------------
-- Trigger: Auth-Nutzer -> Profil
--   1) app_metadata.family_id (nur serverseitig setzbar, z.B. Seed)
--   2) user_metadata.invite_code + passende E-Mail -> Einladung annehmen
--   3) sonst: neue Familie gründen, Nutzer wird Host
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_meta     jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_app      jsonb := coalesce(new.raw_app_meta_data, '{}'::jsonb);
  v_family   uuid;
  v_role     public.app_role := 'member';
  v_type     public.member_type := 'adult';
  v_color    text := '#2F5D50';
  v_name     text := coalesce(nullif(trim(v_meta->>'display_name'), ''), split_part(new.email, '@', 1));
  v_invite   public.invitations;
begin
  if v_app ? 'family_id' then
    v_family := (v_app->>'family_id')::uuid;
    v_role   := coalesce((v_app->>'role')::public.app_role, 'member');
    v_type   := coalesce((v_app->>'member_type')::public.member_type, 'adult');
    v_color  := coalesce(v_meta->>'color', v_color);

  elsif nullif(trim(v_meta->>'invite_code'), '') is not null then
    select * into v_invite from public.invitations i
    where i.code = upper(trim(v_meta->>'invite_code'))
      and lower(i.email) = lower(new.email)
      and i.accepted_at is null and i.expires_at > now()
    for update;

    if not found then
      raise exception 'Der Einladungscode ist ungültig, abgelaufen oder gehört zu einer anderen E-Mail-Adresse.'
        using errcode = 'P0001';
    end if;

    v_family := v_invite.family_id;
    v_role   := v_invite.role;
    v_type   := v_invite.member_type;
    v_color  := v_invite.color;
    v_name   := coalesce(nullif(trim(v_meta->>'display_name'), ''), v_invite.display_name);

  else
    insert into public.families (name)
    values (coalesce(nullif(trim(v_meta->>'family_name'), ''), 'Familie ' || v_name))
    returning id into v_family;
    v_role := 'host';
  end if;

  insert into public.profiles (id, family_id, display_name, email, role, member_type, color)
  values (new.id, v_family, left(v_name, 60), new.email, v_role, v_type, v_color);

  if v_invite.id is not null then
    update public.invitations set accepted_at = now(), accepted_by = new.id where id = v_invite.id;
  end if;

  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Trigger: Profiländerungen absichern
-- ---------------------------------------------------------------------
create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.id <> old.id or new.family_id <> old.family_id then
    raise exception 'Profil-ID und Familie können nicht geändert werden.' using errcode = '42501';
  end if;

  -- Service-Role / SQL-Konsole (kein JWT) darf alles
  if auth.uid() is null then
    new.updated_at := now();
    return new;
  end if;

  if (new.role, new.member_type, new.is_active) is distinct from (old.role, old.member_type, old.is_active)
     and not public.is_host() then
    raise exception 'Nur der Host kann Rollen, Mitgliedstyp oder Kontostatus ändern.' using errcode = '42501';
  end if;

  if old.role = 'host' and old.is_active and (new.role <> 'host' or not new.is_active) then
    if not exists (
      select 1 from public.profiles p
      where p.family_id = old.family_id and p.role = 'host' and p.is_active and p.id <> old.id
    ) then
      raise exception 'Die Familie braucht mindestens einen aktiven Host.' using errcode = 'P0001';
    end if;
  end if;

  new.updated_at := now();
  return new;
end $$;

create trigger profiles_guard
  before update on public.profiles
  for each row execute function public.guard_profile_update();

create trigger families_touch before update on public.families
  for each row execute function public.touch_updated_at();

-- Modul-Änderungen: Zeitstempel + Autor
create or replace function public.stamp_permission_change()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;

create trigger family_modules_stamp before insert or update on public.family_modules
  for each row execute function public.stamp_permission_change();
create trigger member_module_access_stamp before insert or update on public.member_module_access
  for each row execute function public.stamp_permission_change();
create trigger dashboard_layouts_touch before update on public.dashboard_layouts
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.families             enable row level security;
alter table public.profiles             enable row level security;
alter table public.modules              enable row level security;
alter table public.family_modules       enable row level security;
alter table public.member_module_access enable row level security;
alter table public.invitations          enable row level security;
alter table public.dashboard_layouts    enable row level security;

-- families
create policy "Familie lesen" on public.families for select to authenticated
  using (id = (select public.current_family_id()));
create policy "Host benennt Familie um" on public.families for update to authenticated
  using (id = (select public.current_family_id()) and (select public.is_host()))
  with check (id = (select public.current_family_id()));

-- profiles
create policy "Profile der eigenen Familie lesen" on public.profiles for select to authenticated
  using (family_id = (select public.current_family_id()) or id = (select auth.uid()));
create policy "Eigenes Profil bearbeiten" on public.profiles for update to authenticated
  using (id = (select auth.uid()) or ((select public.is_host()) and family_id = (select public.current_family_id())))
  with check (family_id = (select public.current_family_id()) or id = (select auth.uid()));
-- Insert/Delete nur über Trigger bzw. Edge Function (Service Role)

-- modules (Katalog)
create policy "Modulkatalog lesen" on public.modules for select to authenticated using (true);

-- family_modules
create policy "Modulstatus lesen" on public.family_modules for select to authenticated
  using (family_id = (select public.current_family_id()));
create policy "Host schaltet Module" on public.family_modules for update to authenticated
  using (family_id = (select public.current_family_id()) and (select public.is_host()))
  with check (
    family_id = (select public.current_family_id())
    and (enabled or not exists (select 1 from public.modules m where m.key = module_key and m.is_core))
  );

-- member_module_access
create policy "Eigene Freigaben lesen, Host alle" on public.member_module_access for select to authenticated
  using (
    profile_id = (select auth.uid())
    or ((select public.is_host()) and exists (
      select 1 from public.profiles p where p.id = profile_id and p.family_id = (select public.current_family_id())))
  );
create policy "Host vergibt Freigaben" on public.member_module_access for all to authenticated
  using ((select public.is_host()) and exists (
      select 1 from public.profiles p where p.id = profile_id and p.family_id = (select public.current_family_id())))
  with check ((select public.is_host()) and exists (
      select 1 from public.profiles p where p.id = profile_id and p.family_id = (select public.current_family_id()))
    and not exists (select 1 from public.modules m where m.key = module_key and m.is_core));

-- invitations
create policy "Host verwaltet Einladungen" on public.invitations for all to authenticated
  using (family_id = (select public.current_family_id()) and (select public.is_host()))
  with check (family_id = (select public.current_family_id()) and (select public.is_host()));

-- dashboard_layouts
create policy "Eigenes Dashboard" on public.dashboard_layouts for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
