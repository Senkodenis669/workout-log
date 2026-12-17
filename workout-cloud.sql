begin;
create table if not exists public.workout_snapshots (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  revision integer not null check (revision >= 1),
  payload jsonb not null check (
    jsonb_typeof(payload) = 'object'
    and payload ? 'workouts'
    and jsonb_typeof(payload -> 'workouts') = 'array'
  )
);
alter table public.workout_snapshots enable row level security;
revoke all on public.workout_snapshots from public, anon, authenticated;
grant select, insert, update on public.workout_snapshots to authenticated;
drop policy if exists "read own diary" on public.workout_snapshots;
drop policy if exists "insert own diary" on public.workout_snapshots;
drop policy if exists "update own diary" on public.workout_snapshots;
create policy "read own diary" on public.workout_snapshots
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "insert own diary" on public.workout_snapshots
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "update own diary" on public.workout_snapshots
  for update to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
commit;
