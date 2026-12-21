-- Leaderboard for the game Bolts. The server keeps the clock, so nobody can send in a fake time.
-- Run once in Supabase, after setup.sql.

create table private.bolts_runs (
  id uuid primary key default gen_random_uuid(),
  who text not null,
  started_at timestamptz not null default now()
);
create index bolts_runs_started_idx on private.bolts_runs (started_at);
alter table private.bolts_runs enable row level security;

create table public.bolts_times (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 16),
  ms integer not null check (ms between 15000 and 86400000),
  created_at timestamptz not null default now()
);
create index bolts_times_ms_idx on public.bolts_times (ms);
alter table public.bolts_times enable row level security;
revoke all on public.bolts_times from anon, authenticated;
grant select, delete on public.bolts_times to authenticated;
create policy "staff can see times" on public.bolts_times for select to authenticated using (private.is_staff());
create policy "staff can delete times" on public.bolts_times for delete to authenticated using (private.is_staff());

-- The clock starts when the player starts.
create function private.start_bolts() returns uuid
language plpgsql security definer set search_path = '' as $$
declare person text := private.visitor(); run_id uuid;
begin
  delete from private.bolts_runs r where r.started_at < now() - interval '1 day';
  if (select count(*) from private.bolts_runs r where r.who = person and r.started_at > now() - interval '1 hour') >= 60 then
    raise exception 'That is a lot of tries! Wait a little while and try again.';
  end if;
  insert into private.bolts_runs (who) values (person) returning id into run_id;
  return run_id;
end $$;

-- The clock stops when the player gets out. Returns the time in milliseconds.
create function private.finish_bolts(run_id uuid, name text) returns integer
language plpgsql security definer set search_path = '' as $$
declare started timestamptz; took integer; clean text := btrim(coalesce(name, ''));
begin
  if char_length(clean) not between 1 and 16 then raise exception 'Type a name, 16 letters at most.'; end if;
  delete from private.bolts_runs r where r.id = run_id returning r.started_at into started;
  if started is null then raise exception 'That escape timed out. Try again.'; end if;
  took := (extract(epoch from (now() - started)) * 1000)::integer;
  if took < 15000 then raise exception 'That was too fast to be real.'; end if;
  insert into public.bolts_times (name, ms) values (clean, least(took, 86400000));
  return took;
end $$;

-- The 10 fastest, one per name.
create function private.bolts_board() returns table (name text, ms integer)
language sql stable security definer set search_path = '' as $$
  select b.name, b.ms from (
    select distinct on (lower(t.name)) t.name, t.ms from public.bolts_times t order by lower(t.name), t.ms
  ) b order by b.ms limit 10;
$$;

create function public.start_bolts() returns uuid language sql security definer set search_path = '' as $$ select private.start_bolts(); $$;
create function public.finish_bolts(run_id uuid, name text) returns integer language sql security definer set search_path = '' as $$ select private.finish_bolts(run_id, name); $$;
create function public.bolts_board() returns table (name text, ms integer) language sql stable security definer set search_path = '' as $$ select * from private.bolts_board(); $$;

revoke execute on function private.start_bolts(), private.finish_bolts(uuid, text), private.bolts_board(),
  public.start_bolts(), public.finish_bolts(uuid, text), public.bolts_board() from public;
grant execute on function private.start_bolts(), private.finish_bolts(uuid, text), private.bolts_board(),
  public.start_bolts(), public.finish_bolts(uuid, text), public.bolts_board() to anon, authenticated;

-- Fix: the clock stops the moment the player escapes, not when they finish typing their name.
alter table private.bolts_runs add column if not exists ended_at timestamptz;

create or replace function private.stop_bolts(run_id uuid) returns void
language sql security definer set search_path = '' as $$
  update private.bolts_runs r set ended_at = now() where r.id = run_id and r.ended_at is null;
$$;

create or replace function private.finish_bolts(run_id uuid, name text) returns integer
language plpgsql security definer set search_path = '' as $$
declare started timestamptz; stopped timestamptz; took integer; clean text := btrim(coalesce(name, ''));
begin
  if char_length(clean) not between 1 and 16 then raise exception 'Type a name, 16 letters at most.'; end if;
  delete from private.bolts_runs r where r.id = run_id returning r.started_at, coalesce(r.ended_at, now()) into started, stopped;
  if started is null then raise exception 'That escape timed out. Try again.'; end if;
  took := (extract(epoch from (stopped - started)) * 1000)::integer;
  if took < 20000 then raise exception 'That was too fast to be real.'; end if;
  insert into public.bolts_times (name, ms) values (clean, least(took, 86400000));
  return took;
end $$;

create or replace function public.stop_bolts(run_id uuid) returns void language sql security definer set search_path = '' as $$ select private.stop_bolts(run_id); $$;
revoke execute on function private.stop_bolts(uuid), public.stop_bolts(uuid) from public;
grant execute on function private.stop_bolts(uuid), public.stop_bolts(uuid) to anon, authenticated;

-- Bolt Rush shares the leaderboard tables. Each time says which game it is for.
alter table private.bolts_runs add column if not exists game text not null default 'bolts' check (game in ('bolts', 'rush'));
alter table public.bolts_times add column if not exists game text not null default 'bolts' check (game in ('bolts', 'rush'));
drop index if exists public.bolts_times_ms_idx;
create index if not exists bolts_times_game_ms_idx on public.bolts_times (game, ms);

create or replace function private.start_bolts(which text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare person text := private.visitor(); run_id uuid;
begin
  if which is null or which not in ('bolts', 'rush') then raise exception 'That game does not exist.'; end if;
  delete from private.bolts_runs r where r.started_at < now() - interval '1 day';
  if (select count(*) from private.bolts_runs r where r.who = person and r.started_at > now() - interval '1 hour') >= 60 then
    raise exception 'That is a lot of tries! Wait a little while and try again.';
  end if;
  insert into private.bolts_runs (who, game) values (person, which) returning id into run_id;
  return run_id;
end $$;

create or replace function private.finish_bolts(run_id uuid, name text) returns integer
language plpgsql security definer set search_path = '' as $$
declare started timestamptz; stopped timestamptz; which text; took integer; clean text := btrim(coalesce(name, ''));
begin
  if char_length(clean) not between 1 and 16 then raise exception 'Type a name, 16 letters at most.'; end if;
  delete from private.bolts_runs r where r.id = run_id returning r.started_at, coalesce(r.ended_at, now()), r.game into started, stopped, which;
  if started is null then raise exception 'That escape timed out. Try again.'; end if;
  took := (extract(epoch from (stopped - started)) * 1000)::integer;
  if took < 20000 then raise exception 'That was too fast to be real.'; end if;
  insert into public.bolts_times (name, ms, game) values (clean, least(took, 86400000), which);
  return took;
end $$;

create or replace function private.bolts_board(which text) returns table (name text, ms integer)
language sql stable security definer set search_path = '' as $$
  select b.name, b.ms from (
    select distinct on (lower(t.name)) t.name, t.ms from public.bolts_times t where t.game = which order by lower(t.name), t.ms
  ) b order by b.ms limit 10;
$$;
create or replace function private.bolts_board() returns table (name text, ms integer)
language sql stable security definer set search_path = '' as $$ select * from private.bolts_board('bolts'); $$;

create or replace function public.start_bolts(which text) returns uuid language sql security definer set search_path = '' as $$ select private.start_bolts(which); $$;
create or replace function public.bolts_board(which text) returns table (name text, ms integer) language sql stable security definer set search_path = '' as $$ select * from private.bolts_board(which); $$;
revoke execute on function private.start_bolts(text), private.bolts_board(text), public.start_bolts(text), public.bolts_board(text) from public;
grant execute on function private.start_bolts(text), private.bolts_board(text), public.start_bolts(text), public.bolts_board(text) to anon, authenticated;
