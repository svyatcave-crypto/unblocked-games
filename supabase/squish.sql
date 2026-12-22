-- Player-built parkours for Squish Drive, with the squishies people made for them.
-- Run once in Supabase, after more.sql.

create table public.squish_courses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[0-9]{2,4}$'),
  name text not null check (char_length(name) between 1 and 30),
  author text not null default '' check (char_length(author) <= 24),
  data jsonb not null,
  created_at timestamptz not null default now()
);
create index squish_courses_created_idx on public.squish_courses (created_at);
alter table public.squish_courses enable row level security;
revoke all on public.squish_courses from anon, authenticated;
grant select on public.squish_courses to anon, authenticated;
grant delete on public.squish_courses to authenticated;
create policy "Anyone can play parkours" on public.squish_courses for select to anon, authenticated using (true);
create policy "Staff delete parkours" on public.squish_courses for delete to authenticated using ((select private.is_staff()));

create function private.send_squish_course(name text, author text, course jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  person text := private.visitor(); new_code text; part jsonb; toy jsonb; toys jsonb := '[]'::jsonb;
  maker text := left(btrim(coalesce(author, '')), 24);
  title text := left(coalesce(nullif(btrim(coalesce(name, '')), ''), nullif(btrim(coalesce(author, '')), ''), 'Player''s parkour'), 30);
begin
  if course is null or jsonb_typeof(course) <> 'object' or octet_length(course::text) > 9000
    or coalesce(jsonb_typeof(course -> 'parts'), '') <> 'array' or coalesce(jsonb_typeof(course -> 'toys'), '') <> 'array' or coalesce(course ->> 'look', '') !~ '^[0-4]$' then raise exception 'This parkour does not work.'; end if;
  if jsonb_array_length(course -> 'parts') not between 3 and 50 then raise exception 'A parkour needs 3 to 50 pieces.'; end if;
  if jsonb_array_length(course -> 'toys') > 6 then raise exception 'A parkour can have 6 homemade squishies.'; end if;
  for part in select value from jsonb_array_elements(course -> 'parts') loop
    if part::text !~ '^\["(plat|crumb|slide|lift|bounce|cp)", [0-2], -?[0-2], [0-3]\]$' then raise exception 'This parkour does not work.'; end if;
  end loop;
  -- Keep only the parts of a squishy the game knows.
  for toy in select value from jsonb_array_elements(course -> 'toys') loop
    if jsonb_typeof(toy) <> 'object' or char_length(coalesce(toy ->> 'name', '')) not between 1 and 20 or coalesce(toy ->> 'col', '') !~* '^#[0-9a-f]{6}$' or coalesce(toy ->> 'dark', '') !~* '^#[0-9a-f]{6}$'
      or coalesce(toy ->> 'decor', '') !~ '^(none|beads|stars|sprinkle|bubble|foam|sand|ice)$' or coalesce((toy -> 'hs')::text, '') !~ '^\[([0-9]{1,3}, ){40}[0-9]{1,3}\]$'
      or exists (select 1 from unnest(array['w', 'h', 'rise', 'wob', 'sound', 'face']) k where coalesce(toy ->> k, '') !~ '^[0-9]{1,3}$') then raise exception 'One of your squishies does not work.'; end if;
    toys := toys || jsonb_build_array(jsonb_build_object('name', toy -> 'name', 'col', toy -> 'col', 'dark', toy -> 'dark', 'decor', toy -> 'decor', 'hs', toy -> 'hs', 'w', toy -> 'w', 'h', toy -> 'h', 'rise', toy -> 'rise', 'wob', toy -> 'wob', 'sound', toy -> 'sound', 'face', toy -> 'face'));
  end loop;

  perform pg_advisory_xact_lock(7203);
  delete from private.saves where at < now() - interval '1 hour';
  if not private.is_staff() and (select count(*) from private.saves s where s.who = person) >= 30 then
    raise exception 'That is a lot of uploads! Wait a little while and try again.';
  end if;
  insert into private.saves (who) values (person);
  select t.c into new_code from (
    select lpad(n::text, 2, '0') as c from generate_series(0, 99) n union all
    select lpad(n::text, 3, '0') from generate_series(0, 999) n union all
    select lpad(n::text, 4, '0') from generate_series(0, 9999) n) t
    where not exists (select 1 from public.squish_courses m where m.code = t.c) order by char_length(t.c), random() limit 1;
  if new_code is null then raise exception 'There is no room for more parkours right now.'; end if;
  insert into public.squish_courses (code, name, author, data)
    values (new_code, title, maker, jsonb_build_object('look', (course ->> 'look')::integer, 'parts', course -> 'parts', 'toys', toys));
  return new_code;
end $$;
create function public.send_squish_course(name text, author text, course jsonb) returns text
language sql set search_path = '' as $$ select private.send_squish_course(name, author, course); $$;
revoke execute on function private.send_squish_course(text, text, jsonb), public.send_squish_course(text, text, jsonb) from public;
grant execute on function private.send_squish_course(text, text, jsonb), public.send_squish_course(text, text, jsonb) to anon, authenticated;

-- Count visits and finishes for Squish Drive too.
do $do$ declare src text := pg_get_functiondef('private.note_game(text, text, boolean)'::regprocedure); begin
  if src not like '%squish-drive%' then
    if src not like '%''moto-hills'', %' then raise exception 'note_game looks different than expected'; end if;
    execute replace(src, '''moto-hills'', ', '''moto-hills'', ''squish-drive'', ');
  end if;
end $do$;
