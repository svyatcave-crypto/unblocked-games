-- Player-made Moto Hills tracks, games uploaded from other sites, and visit counts.
-- Run once in Supabase, after setup.sql.

-- ---------- Moto Hills tracks ----------

create table public.moto_tracks (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[0-9]{2,4}$'),
  name text not null check (char_length(name) between 1 and 30),
  author text not null default '' check (char_length(author) <= 24),
  data jsonb not null,
  created_at timestamptz not null default now()
);
create index moto_tracks_created_idx on public.moto_tracks (created_at);
alter table public.moto_tracks enable row level security;
revoke all on public.moto_tracks from anon, authenticated;
grant select on public.moto_tracks to anon, authenticated;
grant delete on public.moto_tracks to authenticated;
create policy "Anyone can ride tracks" on public.moto_tracks for select to anon, authenticated using (true);
create policy "Staff delete tracks" on public.moto_tracks for delete to authenticated using ((select private.is_staff()));

-- Finish times. "track" is 0 to 5 for our own tracks, or the id of a player's track.
create table public.moto_times (
  id uuid primary key default gen_random_uuid(), track text not null, name text not null check (char_length(name) between 1 and 24),
  ms integer not null check (ms between 1000 and 86400000), created_at timestamptz not null default now()
);
create index moto_times_track_idx on public.moto_times (track, ms);
alter table public.moto_times enable row level security;
revoke all on public.moto_times from anon, authenticated;
grant select, delete on public.moto_times to authenticated;
create policy "Staff see times" on public.moto_times for select to authenticated using ((select private.is_staff()));
create policy "Staff delete times" on public.moto_times for delete to authenticated using ((select private.is_staff()));
create function private.forget_moto_times() returns trigger language plpgsql security definer set search_path = '' as $$
begin delete from public.moto_times t where t.track = old.id::text; return old; end $$;
create trigger forget_moto_times after delete on public.moto_tracks for each row execute function private.forget_moto_times();

create table private.moto_runs (id uuid primary key default gen_random_uuid(), who text not null, track text not null, started_at timestamptz not null default now());
create index moto_runs_started_idx on private.moto_runs (started_at);
alter table private.moto_runs enable row level security;

create function private.start_moto(track text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare person text := private.visitor(); new_id uuid;
begin
  if track is null or (track !~ '^[0-5]$' and not exists (select 1 from public.moto_tracks m where m.id::text = track)) then raise exception 'That track is gone.'; end if;
  delete from private.moto_runs r where r.started_at < now() - interval '1 day';
  if (select count(*) from private.moto_runs r where r.who = person and r.started_at > now() - interval '1 hour') >= 600 then raise exception 'That is a lot of rides! Wait a little while.'; end if;
  insert into private.moto_runs (who, track) values (person, start_moto.track) returning id into new_id;
  return new_id;
end $$;
-- The time comes from the game, because pausing stops its clock, but it can't be longer than the ride really took or too fast to be real.
create function private.finish_moto(run_id uuid, name text, ms integer) returns void
language plpgsql security definer set search_path = '' as $$
declare ride private.moto_runs; clean text := btrim(coalesce(name, ''));
begin
  if char_length(clean) not between 1 and 16 then raise exception 'Type a name, 16 letters at most.'; end if;
  delete from private.moto_runs r where r.id = run_id returning * into ride;
  if ride.id is null then raise exception 'That ride timed out. Try again.'; end if;
  if ms is null or ms > extract(epoch from (now() - ride.started_at)) * 1000 + 3000 or ms < (case when ride.track ~ '^[0-5]$' then 18000 else 3000 end) then raise exception 'That time does not look real.'; end if;
  insert into public.moto_times (track, name, ms) values (ride.track, clean, finish_moto.ms);
end $$;
create function private.moto_board(track_id text) returns table (name text, ms integer)
language sql stable security definer set search_path = '' as $$
  select b.name, b.ms from (select distinct on (lower(t.name)) t.name, t.ms from public.moto_times t where t.track = track_id order by lower(t.name), t.ms) b order by b.ms limit 10;
$$;
create function private.moto_records() returns table (track text, ms integer)
language sql stable security definer set search_path = '' as $$ select t.track, min(t.ms) from public.moto_times t group by t.track; $$;
create function public.start_moto(track text) returns uuid language sql set search_path = '' as $$ select private.start_moto(track); $$;
create function public.finish_moto(run_id uuid, name text, ms integer) returns void language sql set search_path = '' as $$ select private.finish_moto(run_id, name, ms); $$;
create function public.moto_board(track_id text) returns table (name text, ms integer) language sql stable set search_path = '' as $$ select * from private.moto_board(track_id); $$;
create function public.moto_records() returns table (track text, ms integer) language sql stable set search_path = '' as $$ select * from private.moto_records(); $$;

create function private.send_moto_track(name text, author text, track jsonb, ms integer) returns text
language plpgsql security definer set search_path = '' as $$
declare
  person text := private.visitor(); new_code text; part jsonb; new_id uuid; bike jsonb;
  maker text := left(btrim(coalesce(author, '')), 24);
  -- No name? Use the maker's name. No maker either? Say it's a player's.
  title text := left(coalesce(nullif(btrim(coalesce(name, '')), ''), nullif(btrim(coalesce(author, '')), ''), 'Player''s track'), 30);
begin
  if ms is null or ms not between 3000 and 86400000 then raise exception 'Beat your track first.'; end if;
  if track is null or jsonb_typeof(track) <> 'object' or octet_length(track::text) > 4000
    or coalesce(jsonb_typeof(track -> 'parts'), '') <> 'array' or coalesce(track ->> 'look', '') !~ '^[0-5]$' then raise exception 'This track does not work.'; end if;
  if jsonb_array_length(track -> 'parts') not between 3 and 60 then raise exception 'A track needs 3 to 60 pieces.'; end if;
  for part in select value from jsonb_array_elements(track -> 'parts') loop
    if part::text !~ '^\["(flat|hill|dip|roll|up|down|pit|saw|saws|hop|slide|swing|spikes|boost|spring|bridge|cp)", [0-2]\]$' then raise exception 'This track does not work.'; end if;
  end loop;

  -- The bike people win: four colors, a name, a helmet style and maybe a glow.
  if track ? 'bike' then
    if jsonb_typeof(track -> 'bike') <> 'object' or char_length(coalesce(track #>> '{bike,name}', '')) not between 1 and 20 or coalesce(track #>> '{bike,top}', '') !~ '^(none|eyes|ears|spikes|horns|crown)$'
      or exists (select 1 from unnest(array['col', 'dark', 'suit', 'helmet']) k where coalesce(track -> 'bike' ->> k, '') !~* '^#[0-9a-f]{6}$') or coalesce(track #>> '{bike,glow}', '#000000') !~* '^#[0-9a-f]{6}$' then raise exception 'This bike does not work.'; end if;
    bike := jsonb_strip_nulls(jsonb_build_object('name', track #> '{bike,name}', 'col', track #> '{bike,col}', 'dark', track #> '{bike,dark}', 'suit', track #> '{bike,suit}', 'helmet', track #> '{bike,helmet}', 'top', track #> '{bike,top}', 'glow', track #> '{bike,glow}'));
  end if;

  perform pg_advisory_xact_lock(7202);
  delete from private.saves where at < now() - interval '1 hour';
  if not private.is_staff() and (select count(*) from private.saves s where s.who = person) >= 30 then
    raise exception 'That is a lot of tracks! Wait a little while and try again.';
  end if;
  insert into private.saves (who) values (person);
  -- Two digits first, longer ones only when the short ones run out.
  select t.c into new_code from (
    select lpad(n::text, 2, '0') as c from generate_series(0, 99) n union all
    select lpad(n::text, 3, '0') from generate_series(0, 999) n union all
    select lpad(n::text, 4, '0') from generate_series(0, 9999) n) t
    where not exists (select 1 from public.moto_tracks m where m.code = t.c) order by char_length(t.c), random() limit 1;
  if new_code is null then raise exception 'There is no room for more tracks right now.'; end if;
  insert into public.moto_tracks (code, name, author, data)
    values (new_code, title, maker, jsonb_strip_nulls(jsonb_build_object('look', (track ->> 'look')::integer, 'parts', track -> 'parts', 'bike', bike))) returning id into new_id;
  -- The maker had to beat it, so theirs is the first time.
  insert into public.moto_times (track, name, ms) values (new_id::text, coalesce(nullif(maker, ''), 'The maker'), send_moto_track.ms);
  return new_code;
end $$;
create function public.send_moto_track(name text, author text, track jsonb, ms integer) returns text
language sql set search_path = '' as $$ select private.send_moto_track(name, author, track, ms); $$;

-- ---------- Games from other sites ----------

create table public.uploads (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 40),
  author text not null default '' check (char_length(author) <= 24),
  about text not null default '' check (char_length(about) <= 200),
  -- html: body is the whole game page. scratch: body is the project number.
  kind text not null check (kind in ('html', 'scratch')),
  body text not null check (octet_length(body) <= 4000000 and (kind = 'html' or body ~ '^[0-9]{1,12}$')),
  status text not null default 'waiting' check (status in ('waiting', 'live')),
  created_at timestamptz not null default now()
);
create index uploads_status_idx on public.uploads (status, created_at desc);
alter table public.uploads enable row level security;
revoke all on public.uploads from anon, authenticated;
grant select on public.uploads to anon, authenticated;
grant update (status), delete on public.uploads to authenticated;
-- Nobody but staff sees a game until an admin has checked it.
create policy "Anyone can play checked uploads" on public.uploads for select to anon, authenticated using (status = 'live' or (select private.is_staff()));
create policy "Staff check uploads" on public.uploads for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "Staff delete uploads" on public.uploads for delete to authenticated using ((select private.is_staff()));

create function private.send_upload(title text, author text, about text, kind text, body text) returns text
language plpgsql security definer set search_path = '' as $$
declare person text := private.visitor(); staff boolean := private.is_staff();
begin
  if char_length(btrim(coalesce(title, ''))) not between 1 and 40 then raise exception 'Give your game a name.'; end if;
  if kind is null or kind not in ('html', 'scratch') or body is null or (kind = 'scratch' and body !~ '^[0-9]{1,12}$') then raise exception 'That game does not work here.'; end if;
  if octet_length(body) > 4000000 then raise exception 'That game is too big. It can be 4 MB at most.'; end if;
  perform pg_advisory_xact_lock(7203);
  delete from private.saves where at < now() - interval '1 hour';
  if not staff and ((select count(*) from private.saves s where s.who = person) >= 30 or (select count(*) from public.uploads u where u.status = 'waiting') >= 30) then
    raise exception 'A lot of games are waiting to be checked. Try again later.';
  end if;
  insert into private.saves (who) values (person);
  insert into public.uploads (title, author, about, kind, body, status)
    values (btrim(title), left(btrim(coalesce(author, '')), 24), left(btrim(coalesce(about, '')), 200), kind, body, case when staff then 'live' else 'waiting' end);
  return case when staff then 'live' else 'waiting' end;
end $$;
create function public.send_upload(title text, author text, about text, kind text, body text) returns text
language sql set search_path = '' as $$ select private.send_upload(title, author, about, kind, body); $$;

-- ---------- Visits and finishes ----------

create table public.game_stats (game text primary key, visits integer not null default 0, finished integer not null default 0);
alter table public.game_stats enable row level security;
revoke all on public.game_stats from anon, authenticated;
grant select on public.game_stats to anon, authenticated;
create policy "Anyone can see the counts" on public.game_stats for select to anon, authenticated using (true);

-- One row per browser and game, scrambled, so one person finishing twice counts once.
create table private.game_people (
  game text not null, who text not null, ip text not null, last_visit timestamptz, finished boolean not null default false,
  created_at timestamptz not null default now(), primary key (game, who)
);
create index game_people_ip_idx on private.game_people (ip, created_at);
alter table private.game_people enable row level security;

create function private.note_game(game_id text, browser text, done boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare person text; address text := private.visitor(); came integer := 0; won integer := 0;
begin
  if browser is null or browser !~ '^[0-9a-f]{32}$' or game_id is null then return; end if;
  if game_id not in ('run', 'bolts', 'bolt-rush', 'moto-hills', 'race', 'squish-drive', 'coin-canyon', 'monster-king', 'midnight-dash', 'gem-vault', 'bat-wings', 'snack-thief')
    and not exists (select 1 from public.games g where g.id::text = game_id and not g.hidden)
    and not exists (select 1 from public.uploads u where 'u-' || u.id::text = game_id and u.status = 'live') then return; end if;
  person := private.hash(browser);
  if not exists (select 1 from private.game_people p where p.game = game_id and p.who = person) then
    if (select count(*) from private.game_people p where p.ip = address and p.created_at > now() - interval '1 hour') >= 500 then return; end if;
    insert into private.game_people (game, who, ip) values (game_id, person, address) on conflict do nothing;
  end if;
  if done then
    update private.game_people p set finished = true where p.game = game_id and p.who = person and not p.finished;
    get diagnostics won = row_count;
  else
    update private.game_people p set last_visit = now() where p.game = game_id and p.who = person and (p.last_visit is null or p.last_visit < now() - interval '1 minute');
    get diagnostics came = row_count;
  end if;
  if came + won > 0 then
    insert into public.game_stats as s (game, visits, finished) values (game_id, came, won)
      on conflict (game) do update set visits = s.visits + excluded.visits, finished = s.finished + excluded.finished;
  end if;
end $$;
create function public.note_game(game_id text, browser text, done boolean) returns void
language sql set search_path = '' as $$ select private.note_game(game_id, browser, done); $$;

revoke execute on function private.send_moto_track(text, text, jsonb, integer), public.send_moto_track(text, text, jsonb, integer), private.start_moto(text), public.start_moto(text), private.finish_moto(uuid, text, integer), public.finish_moto(uuid, text, integer), private.moto_board(text), public.moto_board(text), private.moto_records(), public.moto_records(), private.send_upload(text, text, text, text, text), public.send_upload(text, text, text, text, text),
  private.note_game(text, text, boolean), public.note_game(text, text, boolean), private.forget_moto_times() from public;
grant execute on function private.send_moto_track(text, text, jsonb, integer), public.send_moto_track(text, text, jsonb, integer), private.start_moto(text), public.start_moto(text), private.finish_moto(uuid, text, integer), public.finish_moto(uuid, text, integer), private.moto_board(text), public.moto_board(text), private.moto_records(), public.moto_records(), private.send_upload(text, text, text, text, text), public.send_upload(text, text, text, text, text),
  private.note_game(text, text, boolean), public.note_game(text, text, boolean) to anon, authenticated;
