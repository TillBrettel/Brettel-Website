-- =====================================================================
-- Family OS – Modultabellen, RLS, Funktionen
-- Jede Policy prüft: gleiche Familie + Modulzugriff (has_module).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Kalender
-- ---------------------------------------------------------------------
create table public.events (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null default public.current_family_id() references public.families (id) on delete cascade,
  created_by  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title       text not null check (char_length(trim(title)) between 1 and 120),
  description text check (char_length(description) <= 2000),
  location    text check (char_length(location) <= 200),
  start_at    timestamptz not null,
  end_at      timestamptz not null,
  all_day     boolean not null default false,
  visibility  public.event_visibility not null default 'family',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (end_at >= start_at)
);
create index events_family_start_idx on public.events (family_id, start_at);
create trigger events_touch before update on public.events
  for each row execute function public.touch_updated_at();

alter table public.events enable row level security;
create policy "Termine lesen" on public.events for select to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('calendar'))
         and (visibility = 'family' or created_by = (select auth.uid())));
create policy "Termine anlegen" on public.events for insert to authenticated
  with check (family_id = (select public.current_family_id()) and (select public.has_module('calendar'))
              and created_by = (select auth.uid()));
create policy "Termine bearbeiten" on public.events for update to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('calendar'))
         and (created_by = (select auth.uid()) or ((select public.is_host()) and visibility = 'family')))
  with check (family_id = (select public.current_family_id()));
create policy "Termine löschen" on public.events for delete to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('calendar'))
         and (created_by = (select auth.uid()) or ((select public.is_host()) and visibility = 'family')));

-- ---------------------------------------------------------------------
-- Abwesenheiten (werden auch im Kalender angezeigt)
-- ---------------------------------------------------------------------
create table public.absences (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null default public.current_family_id() references public.families (id) on delete cascade,
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  created_by  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  type        public.absence_type not null default 'vacation',
  title       text not null check (char_length(trim(title)) between 1 and 120),
  note        text check (char_length(note) <= 1000),
  start_date  date not null,
  end_date    date not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (end_date >= start_date)
);
create index absences_family_dates_idx on public.absences (family_id, start_date, end_date);
create trigger absences_touch before update on public.absences
  for each row execute function public.touch_updated_at();

alter table public.absences enable row level security;
create policy "Abwesenheiten lesen" on public.absences for select to authenticated
  using (family_id = (select public.current_family_id())
         and ((select public.has_module('absences')) or (select public.has_module('calendar'))));
create policy "Abwesenheiten anlegen" on public.absences for insert to authenticated
  with check (family_id = (select public.current_family_id()) and (select public.has_module('absences'))
              and created_by = (select auth.uid()) and public.can_manage_profile(profile_id));
create policy "Abwesenheiten bearbeiten" on public.absences for update to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('absences'))
         and (created_by = (select auth.uid()) or public.can_manage_profile(profile_id)))
  with check (family_id = (select public.current_family_id()) and public.can_manage_profile(profile_id));
create policy "Abwesenheiten löschen" on public.absences for delete to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('absences'))
         and (created_by = (select auth.uid()) or public.can_manage_profile(profile_id)));

-- ---------------------------------------------------------------------
-- Aufgaben
-- ---------------------------------------------------------------------
create table public.tasks (
  id           uuid primary key default gen_random_uuid(),
  family_id    uuid not null default public.current_family_id() references public.families (id) on delete cascade,
  created_by   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title        text not null check (char_length(trim(title)) between 1 and 160),
  description  text check (char_length(description) <= 2000),
  priority     public.task_priority not null default 'medium',
  status       public.task_status not null default 'open',
  due_at       timestamptz,
  completed_at timestamptz,
  completed_by uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index tasks_family_status_idx on public.tasks (family_id, status, due_at);

create table public.task_assignees (
  task_id     uuid not null references public.tasks (id) on delete cascade,
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  family_id   uuid not null default public.current_family_id() references public.families (id) on delete cascade,
  assigned_at timestamptz not null default now(),
  primary key (task_id, profile_id)
);
create index task_assignees_profile_idx on public.task_assignees (profile_id);

create or replace function public.is_task_assignee(p_task uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.task_assignees a where a.task_id = p_task and a.profile_id = auth.uid())
$$;

-- Zugewiesene (nicht Ersteller/Host) dürfen ausschließlich den Status ändern.
create or replace function public.guard_task_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null
     and old.created_by <> auth.uid()
     and not public.is_host()
     and (new.title, new.description, new.priority, new.due_at, new.family_id, new.created_by)
         is distinct from (old.title, old.description, old.priority, old.due_at, old.family_id, old.created_by)
  then
    raise exception 'Du kannst diese Aufgabe nur als erledigt oder offen markieren.' using errcode = '42501';
  end if;

  if new.status is distinct from old.status then
    if new.status = 'done' then
      new.completed_at := now();
      new.completed_by := auth.uid();
    else
      new.completed_at := null;
      new.completed_by := null;
    end if;
  end if;

  new.updated_at := now();
  return new;
end $$;

create trigger tasks_guard before update on public.tasks
  for each row execute function public.guard_task_update();

alter table public.tasks enable row level security;
alter table public.task_assignees enable row level security;

create policy "Aufgaben lesen" on public.tasks for select to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('tasks')));
create policy "Aufgaben anlegen" on public.tasks for insert to authenticated
  with check (family_id = (select public.current_family_id()) and (select public.has_module('tasks'))
              and created_by = (select auth.uid()));
create policy "Aufgaben bearbeiten/abhaken" on public.tasks for update to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('tasks'))
         and (created_by = (select auth.uid()) or (select public.is_host()) or public.is_task_assignee(id)))
  with check (family_id = (select public.current_family_id()));
create policy "Aufgaben löschen" on public.tasks for delete to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('tasks'))
         and (created_by = (select auth.uid()) or (select public.is_host())));

create policy "Zuweisungen lesen" on public.task_assignees for select to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('tasks')));
create policy "Zuweisungen setzen" on public.task_assignees for insert to authenticated
  with check (
    family_id = (select public.current_family_id()) and (select public.has_module('tasks'))
    and exists (select 1 from public.tasks t where t.id = task_id and t.family_id = task_assignees.family_id
                and (t.created_by = (select auth.uid()) or (select public.is_host())))
    and exists (select 1 from public.profiles p where p.id = profile_id and p.family_id = task_assignees.family_id and p.is_active)
  );
create policy "Zuweisungen entfernen" on public.task_assignees for delete to authenticated
  using (
    family_id = (select public.current_family_id()) and (select public.has_module('tasks'))
    and exists (select 1 from public.tasks t where t.id = task_id
                and (t.created_by = (select auth.uid()) or (select public.is_host())))
  );

-- ---------------------------------------------------------------------
-- Rezepte & Essensplan
-- ---------------------------------------------------------------------
create table public.recipes (
  id            uuid primary key default gen_random_uuid(),
  family_id     uuid not null default public.current_family_id() references public.families (id) on delete cascade,
  created_by    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title         text not null check (char_length(trim(title)) between 1 and 120),
  description   text check (char_length(description) <= 1000),
  instructions  text check (char_length(instructions) <= 10000),
  servings      int not null default 4 check (servings between 1 and 50),
  prep_minutes  int check (prep_minutes between 0 and 1440),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index recipes_family_idx on public.recipes (family_id, title);
create trigger recipes_touch before update on public.recipes
  for each row execute function public.touch_updated_at();

create table public.recipe_ingredients (
  id          uuid primary key default gen_random_uuid(),
  recipe_id   uuid not null references public.recipes (id) on delete cascade,
  family_id   uuid not null default public.current_family_id() references public.families (id) on delete cascade,
  name        text not null check (char_length(trim(name)) between 1 and 80),
  quantity    numeric(10,2) check (quantity is null or quantity > 0),
  unit        text check (char_length(unit) <= 20),
  sort_order  int not null default 0
);
create index recipe_ingredients_recipe_idx on public.recipe_ingredients (recipe_id, sort_order);

create table public.meal_plan_entries (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null default public.current_family_id() references public.families (id) on delete cascade,
  plan_date   date not null,
  meal_type   public.meal_type not null,
  recipe_id   uuid references public.recipes (id) on delete set null,
  title       text check (char_length(title) <= 120),
  note        text check (char_length(note) <= 300),
  created_by  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (family_id, plan_date, meal_type),
  check (recipe_id is not null or nullif(trim(title), '') is not null)
);
create trigger meal_plan_touch before update on public.meal_plan_entries
  for each row execute function public.touch_updated_at();

alter table public.recipes            enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.meal_plan_entries  enable row level security;

create policy "Rezepte lesen" on public.recipes for select to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('meals')));
create policy "Rezepte anlegen" on public.recipes for insert to authenticated
  with check (family_id = (select public.current_family_id()) and (select public.has_module('meals'))
              and created_by = (select auth.uid()));
create policy "Rezepte bearbeiten" on public.recipes for update to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('meals')))
  with check (family_id = (select public.current_family_id()));
create policy "Rezepte löschen" on public.recipes for delete to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('meals'))
         and (created_by = (select auth.uid()) or (select public.is_host())));

create policy "Zutaten verwalten" on public.recipe_ingredients for all to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('meals')))
  with check (family_id = (select public.current_family_id()) and (select public.has_module('meals'))
              and exists (select 1 from public.recipes r where r.id = recipe_id and r.family_id = recipe_ingredients.family_id));

create policy "Essensplan verwalten" on public.meal_plan_entries for all to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('meals')))
  with check (family_id = (select public.current_family_id()) and (select public.has_module('meals'))
              and (recipe_id is null or exists (select 1 from public.recipes r where r.id = recipe_id and r.family_id = meal_plan_entries.family_id)));

-- ---------------------------------------------------------------------
-- Einkaufsliste
-- ---------------------------------------------------------------------
create table public.shopping_items (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null default public.current_family_id() references public.families (id) on delete cascade,
  name        text not null check (char_length(trim(name)) between 1 and 80),
  quantity    numeric(10,2) check (quantity is null or quantity > 0),
  unit        text check (char_length(unit) <= 20),
  category    text not null default 'Sonstiges' check (char_length(category) <= 40),
  note        text check (char_length(note) <= 200),
  checked     boolean not null default false,
  checked_by  uuid references public.profiles (id) on delete set null,
  checked_at  timestamptz,
  added_by    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  source_recipe_id uuid references public.recipes (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index shopping_family_idx on public.shopping_items (family_id, checked, category);

create or replace function public.stamp_shopping_item()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.checked is distinct from old.checked then
    new.checked_by := case when new.checked then auth.uid() end;
    new.checked_at := case when new.checked then now() end;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger shopping_stamp before update on public.shopping_items
  for each row execute function public.stamp_shopping_item();

alter table public.shopping_items enable row level security;
create policy "Einkaufsliste lesen" on public.shopping_items for select to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('shopping')));
create policy "Einkaufsliste ergänzen" on public.shopping_items for insert to authenticated
  with check (family_id = (select public.current_family_id()) and (select public.has_module('shopping'))
              and added_by = (select auth.uid()));
create policy "Einkaufsliste bearbeiten" on public.shopping_items for update to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('shopping')))
  with check (family_id = (select public.current_family_id()));
create policy "Einkaufsliste löschen" on public.shopping_items for delete to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('shopping')));

-- Zutaten -> Einkaufsliste (SECURITY INVOKER: RLS beider Module greift)
-- Gleiche Zutat + Einheit wird mit offenen Einträgen zusammengeführt.
create or replace function public.add_ingredients_to_shopping(p_recipe_ids uuid[], p_factor numeric default 1)
returns int language plpgsql security invoker set search_path = '' as $$
declare
  r record;
  v_count int := 0;
  v_existing uuid;
begin
  if not public.has_module('shopping') or not public.has_module('meals') then
    raise exception 'Dafür brauchst du Zugriff auf Essensplaner und Einkaufsliste.' using errcode = '42501';
  end if;

  for r in
    select lower(trim(i.name)) as key_name, min(trim(i.name)) as name, i.unit,
           sum(i.quantity * coalesce(p_factor, 1)) as qty, (array_agg(i.recipe_id))[1] as recipe_id
    from public.recipe_ingredients i
    join unnest(p_recipe_ids) as x(id) on x.id = i.recipe_id
    group by lower(trim(i.name)), i.unit
  loop
    select s.id into v_existing from public.shopping_items s
    where s.family_id = public.current_family_id() and not s.checked
      and lower(s.name) = r.key_name and s.unit is not distinct from r.unit
    limit 1;

    if v_existing is not null then
      update public.shopping_items
        set quantity = case when quantity is null or r.qty is null then coalesce(quantity, r.qty)
                            else quantity + r.qty end
        where id = v_existing;
    else
      insert into public.shopping_items (name, quantity, unit, category, source_recipe_id)
      values (r.name, r.qty, r.unit, 'Aus dem Essensplan', r.recipe_id);
    end if;
    v_count := v_count + 1;
  end loop;

  return v_count;
end $$;

create or replace function public.add_meal_plan_to_shopping(p_from date, p_to date)
returns int language sql security invoker set search_path = '' as $$
  select public.add_ingredients_to_shopping(
    coalesce(array_agg(e.recipe_id), '{}'::uuid[]), 1)
  from public.meal_plan_entries e
  where e.family_id = public.current_family_id()
    and e.plan_date between p_from and p_to and e.recipe_id is not null
$$;

-- ---------------------------------------------------------------------
-- Galerie
-- ---------------------------------------------------------------------
create table public.albums (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null default public.current_family_id() references public.families (id) on delete cascade,
  title       text not null check (char_length(trim(title)) between 1 and 80),
  description text check (char_length(description) <= 500),
  created_by  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table public.media (
  id           uuid primary key default gen_random_uuid(),
  family_id    uuid not null default public.current_family_id() references public.families (id) on delete cascade,
  album_id     uuid references public.albums (id) on delete set null,
  uploaded_by  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  storage_path text not null unique,
  media_type   public.media_type not null,
  mime_type    text not null,
  size_bytes   bigint not null check (size_bytes > 0),
  caption      text check (char_length(caption) <= 300),
  created_at   timestamptz not null default now(),
  check (split_part(storage_path, '/', 1) = family_id::text)
);
create index media_family_created_idx on public.media (family_id, created_at desc);

alter table public.albums enable row level security;
alter table public.media  enable row level security;

create policy "Alben lesen" on public.albums for select to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('gallery')));
create policy "Alben anlegen" on public.albums for insert to authenticated
  with check (family_id = (select public.current_family_id()) and (select public.has_module('gallery'))
              and created_by = (select auth.uid()));
create policy "Alben ändern" on public.albums for update to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('gallery'))
         and (created_by = (select auth.uid()) or (select public.is_host())))
  with check (family_id = (select public.current_family_id()));
create policy "Alben löschen" on public.albums for delete to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('gallery'))
         and (created_by = (select auth.uid()) or (select public.is_host())));

create policy "Medien lesen" on public.media for select to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('gallery')));
create policy "Medien hochladen" on public.media for insert to authenticated
  with check (family_id = (select public.current_family_id()) and (select public.has_module('gallery'))
              and uploaded_by = (select auth.uid()));
create policy "Medien ändern" on public.media for update to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('gallery'))
         and (uploaded_by = (select auth.uid()) or (select public.is_host())))
  with check (family_id = (select public.current_family_id()));
create policy "Medien löschen" on public.media for delete to authenticated
  using (family_id = (select public.current_family_id()) and (select public.has_module('gallery'))
         and (uploaded_by = (select auth.uid()) or (select public.is_host())));

-- ---------------------------------------------------------------------
-- Stundenplan / WebUntis
-- Zugangsdaten sind für Clients NICHT lesbar (RLS ohne Policy).
-- Nur die Edge Function (Service Role) liest/schreibt sie.
-- ---------------------------------------------------------------------
create table public.untis_connections (
  profile_id    uuid primary key references public.profiles (id) on delete cascade,
  family_id     uuid not null references public.families (id) on delete cascade,
  server        text not null,
  school        text not null,
  username      text not null,
  password_enc  text not null,
  person_id     int,
  person_type   int,
  connected_by  uuid references public.profiles (id) on delete set null,
  last_sync_at  timestamptz,
  created_at    timestamptz not null default now()
);
alter table public.untis_connections enable row level security;
revoke all on public.untis_connections from anon, authenticated;

create or replace function public.untis_connection_status(p_profile uuid)
returns table (connected boolean, server text, school text, username text, last_sync_at timestamptz, can_manage boolean)
language sql stable security definer set search_path = '' as $$
  select (u.profile_id is not null), u.server, u.school, u.username, u.last_sync_at,
         public.can_manage_profile(p.id)
  from public.profiles p
  left join public.untis_connections u on u.profile_id = p.id
  where p.id = p_profile
    and p.family_id = public.current_family_id()
    and public.has_module('timetable')
$$;

-- ---------------------------------------------------------------------
-- Storage: private Buckets, Pfad beginnt immer mit family_id
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('family-media', 'family-media', false, 104857600,
   array['image/jpeg','image/png','image/webp','image/gif','image/heic','video/mp4','video/quicktime','video/webm']),
  ('avatars', 'avatars', false, 5242880,
   array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "Galerie-Dateien lesen" on storage.objects for select to authenticated
  using (bucket_id = 'family-media'
         and (storage.foldername(name))[1] = (select public.current_family_id())::text
         and (select public.has_module('gallery')));
create policy "Galerie-Dateien hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'family-media'
              and (storage.foldername(name))[1] = (select public.current_family_id())::text
              and (select public.has_module('gallery')));
create policy "Galerie-Dateien löschen" on storage.objects for delete to authenticated
  using (bucket_id = 'family-media'
         and (storage.foldername(name))[1] = (select public.current_family_id())::text
         and (owner_id = (select auth.uid())::text or (select public.is_host())));

create policy "Avatare lesen" on storage.objects for select to authenticated
  using (bucket_id = 'avatars'
         and (storage.foldername(name))[1] = (select public.current_family_id())::text);
create policy "Eigenen Avatar hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars'
              and (storage.foldername(name))[1] = (select public.current_family_id())::text
              and (storage.foldername(name))[2] = (select auth.uid())::text);
create policy "Eigenen Avatar ersetzen" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[2] = (select auth.uid())::text)
  with check (bucket_id = 'avatars'
              and (storage.foldername(name))[1] = (select public.current_family_id())::text
              and (storage.foldername(name))[2] = (select auth.uid())::text);
create policy "Eigenen Avatar löschen" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[2] = (select auth.uid())::text);

-- ---------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------
alter table public.shopping_items       replica identity full;
alter table public.tasks                replica identity full;
alter table public.task_assignees       replica identity full;
alter table public.events               replica identity full;
alter table public.absences             replica identity full;
alter table public.meal_plan_entries    replica identity full;
alter table public.family_modules       replica identity full;
alter table public.member_module_access replica identity full;
alter table public.profiles             replica identity full;

alter publication supabase_realtime add table
  public.shopping_items, public.tasks, public.task_assignees, public.events, public.absences,
  public.meal_plan_entries, public.family_modules, public.member_module_access, public.profiles,
  public.media;

-- ---------------------------------------------------------------------
-- Härtung: anon hat keinen Zugriff, SECURITY-DEFINER-Funktionen nur für eingeloggte Nutzer
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.current_family_id(), public.is_host(), public.is_adult(), public.can_manage_profile(uuid),
  public.has_module(text), public.get_my_modules(),
  public.is_task_assignee(uuid), public.untis_connection_status(uuid),
  public.add_ingredients_to_shopping(uuid[], numeric), public.add_meal_plan_to_shopping(date, date)
  to authenticated;
