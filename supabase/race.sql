-- Tracks people draw for Race.
-- Run once in Supabase, after more.sql. The live racing itself keeps nothing in the database.

create table public.race_tracks (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[0-9]{2,4}$'),
  name text not null check (char_length(name) between 1 and 30),
  author text not null default '' check (char_length(author) <= 24),
  data jsonb not null,
  created_at timestamptz not null default now()
);
create index race_tracks_created_idx on public.race_tracks (created_at);
alter table public.race_tracks enable row level security;
revoke all on public.race_tracks from anon, authenticated;
grant select on public.race_tracks to anon, authenticated;
grant delete on public.race_tracks to authenticated;
create policy "Anyone can race on tracks" on public.race_tracks for select to anon, authenticated using (true);
create policy "Staff delete race tracks" on public.race_tracks for delete to authenticated using ((select private.is_staff()));

create function private.send_race_track(name text, author text, track jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  person text := private.visitor(); new_code text; part jsonb;
  maker text := left(btrim(coalesce(author, '')), 24);
  title text := left(coalesce(nullif(btrim(coalesce(name, '')), ''), nullif(btrim(coalesce(author, '')), ''), 'Player''s track'), 30);
begin
  if track is null or jsonb_typeof(track) <> 'object' or octet_length(track::text) > 3000
    or coalesce(jsonb_typeof(track -> 'pts'), '') <> 'array' or coalesce(jsonb_typeof(track -> 'things'), '') <> 'array'
    or coalesce(track ->> 'look', '') !~ '^[0-4]$' or coalesce(track ->> 'laps', '') !~ '^[1-5]$' then raise exception 'This track does not work.'; end if;
  if jsonb_array_length(track -> 'pts') not between 6 and 48 or jsonb_array_length(track -> 'things') > 20 then raise exception 'This track does not work.'; end if;
  for part in select value from jsonb_array_elements(track -> 'pts') loop
    if part::text !~ '^\[[0-9]{1,3}, [0-9]{1,3}\]$' then raise exception 'This track does not work.'; end if;
    if (part ->> 0)::integer not between 8 and 232 or (part ->> 1)::integer not between 8 and 142 then raise exception 'This track does not work.'; end if;
  end loop;
  for part in select value from jsonb_array_elements(track -> 'things') loop
    if part::text !~ '^\[[0-2], [0-9]{1,3}, -?[0-9]\]$' then raise exception 'This track does not work.'; end if;
  end loop;

  perform pg_advisory_xact_lock(7204);
  delete from private.saves where at < now() - interval '1 hour';
  if not private.is_staff() and (select count(*) from private.saves s where s.who = person) >= 30 then
    raise exception 'That is a lot of uploads! Wait a little while and try again.';
  end if;
  insert into private.saves (who) values (person);
  select t.c into new_code from (
    select lpad(n::text, 2, '0') as c from generate_series(0, 99) n union all
    select lpad(n::text, 3, '0') from generate_series(0, 999) n union all
    select lpad(n::text, 4, '0') from generate_series(0, 9999) n) t
    where not exists (select 1 from public.race_tracks m where m.code = t.c) order by char_length(t.c), random() limit 1;
  if new_code is null then raise exception 'There is no room for more tracks right now.'; end if;
  insert into public.race_tracks (code, name, author, data)
    values (new_code, title, maker, jsonb_build_object('look', (track ->> 'look')::integer, 'laps', (track ->> 'laps')::integer, 'pts', track -> 'pts', 'things', track -> 'things'));
  return new_code;
end $$;
create function public.send_race_track(name text, author text, track jsonb) returns text
language sql set search_path = '' as $$ select private.send_race_track(name, author, track); $$;
revoke execute on function private.send_race_track(text, text, jsonb), public.send_race_track(text, text, jsonb) from public;
grant execute on function private.send_race_track(text, text, jsonb), public.send_race_track(text, text, jsonb) to anon, authenticated;

-- Count visits and finishes for Race too.
do $do$ declare src text := pg_get_functiondef('private.note_game(text, text, boolean)'::regprocedure); begin
  if src not like '%''race'', %' then
    if src not like '%''moto-hills'', %' then raise exception 'note_game looks different than expected'; end if;
    execute replace(src, '''moto-hills'', ', '''moto-hills'', ''race'', ');
  end if;
end $do$;
