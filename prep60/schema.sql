create table if not exists public.prep60_rooms (
  room_code text primary key,
  start_date date not null
);

create table if not exists public.prep60_members (
  room_code text not null references public.prep60_rooms(room_code) on delete cascade,
  player_id text not null check (player_id in ('dhanush', 'pragadee')),
  name text not null,
  tasks jsonb not null,
  primary key (room_code, player_id)
);

create table if not exists public.prep60_days (
  room_code text not null,
  player_id text not null,
  day date not null,
  done jsonb not null default '{}'::jsonb,
  notes jsonb not null default '{}'::jsonb,
  primary key (room_code, player_id, day),
  foreign key (room_code, player_id)
    references public.prep60_members(room_code, player_id) on delete cascade
);

create table if not exists public.prep60_taunts (
  id bigint generated always as identity primary key,
  room_code text not null references public.prep60_rooms(room_code) on delete cascade,
  sender_id text not null check (sender_id in ('dhanush', 'pragadee')),
  sender_name text not null,
  recipient_id text not null check (recipient_id in ('dhanush', 'pragadee')),
  message text not null check (char_length(message) between 1 and 240),
  created_at timestamptz not null default now()
);

alter table public.prep60_rooms enable row level security;
alter table public.prep60_members enable row level security;
alter table public.prep60_days enable row level security;
alter table public.prep60_taunts enable row level security;

drop policy if exists prep60_rooms_read on public.prep60_rooms;
create policy prep60_rooms_read on public.prep60_rooms
  for select to anon using (room_code = 'PREP60-ROOM');
drop policy if exists prep60_rooms_create on public.prep60_rooms;
create policy prep60_rooms_create on public.prep60_rooms
  for insert to anon with check (room_code = 'PREP60-ROOM');

drop policy if exists prep60_members_access on public.prep60_members;
create policy prep60_members_access on public.prep60_members
  for all to anon using (room_code = 'PREP60-ROOM')
  with check (room_code = 'PREP60-ROOM');

drop policy if exists prep60_days_access on public.prep60_days;
create policy prep60_days_access on public.prep60_days
  for all to anon using (room_code = 'PREP60-ROOM')
  with check (room_code = 'PREP60-ROOM');

drop policy if exists prep60_taunts_access on public.prep60_taunts;
create policy prep60_taunts_access on public.prep60_taunts
  for all to anon using (room_code = 'PREP60-ROOM')
  with check (room_code = 'PREP60-ROOM');

grant select, insert on public.prep60_rooms to anon;
grant select, insert, update, delete on public.prep60_members to anon;
grant select, insert, update, delete on public.prep60_days to anon;
grant select, insert, update, delete on public.prep60_taunts to anon;
grant usage, select on sequence public.prep60_taunts_id_seq to anon;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'prep60_members'
  ) then
    alter publication supabase_realtime add table public.prep60_members;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'prep60_days'
  ) then
    alter publication supabase_realtime add table public.prep60_days;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'prep60_taunts'
  ) then
    alter publication supabase_realtime add table public.prep60_taunts;
  end if;
end
$$;

-- ===== v2 additions (safe to re-run) =====
-- taunt / alarm / dare message types
alter table public.prep60_taunts add column if not exists kind text not null default 'taunt';

-- add the two health & lifestyle tasks to existing players' checklists (only if missing)
update public.prep60_members
  set tasks = tasks || '[{"id":"skin","label":"Skincare Routine (AM/PM)"}]'::jsonb
  where not (tasks @> '[{"id":"skin"}]'::jsonb);
update public.prep60_members
  set tasks = tasks || '[{"id":"fit","label":"Workout / Physical Fitness"}]'::jsonb
  where not (tasks @> '[{"id":"fit"}]'::jsonb);

-- ===== v4 additions (safe to re-run): lets dhanush reset the challenge, and pushes the reset live to pragadee =====
drop policy if exists prep60_rooms_update on public.prep60_rooms;
create policy prep60_rooms_update on public.prep60_rooms
  for update to anon using (room_code = 'PREP60-ROOM') with check (room_code = 'PREP60-ROOM');
grant update on public.prep60_rooms to anon;
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'prep60_rooms') then
    alter publication supabase_realtime add table public.prep60_rooms;
  end if;
end
$$;

notify pgrst, 'reload schema';
