-- Weekly brief. Read this, then run it once in the Supabase SQL Editor.
--
-- Adds two new tables (a passphrase and a weekly snapshot) and two functions.
-- Changes no existing table, index or function. weekly_brief() is "stable", so
-- Postgres refuses any write inside it. It returns totals only, never an id.
-- After running, copy the passphrase:   select key from brief_key;
--
-- Undo everything:
--   drop function weekly_brief(text, date, date); drop function brief_save(text, date, jsonb);
--   drop table brief_key; drop table brief_history;

create table if not exists brief_key (key text not null);
alter table brief_key enable row level security;   -- no policies: the public key can't read it
revoke all on brief_key from anon, authenticated;
insert into brief_key
  select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
  where not exists (select 1 from brief_key);

create table if not exists brief_history (week date primary key, data jsonb not null);
alter table brief_history enable row level security;
revoke all on brief_history from anon, authenticated;

create or replace function weekly_brief(p_key text, p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
set statement_timeout = '60s'
as $$
declare
  f text := p_from::text;           -- "timestamp" is text or timestamptz by table; as text both start YYYY-MM-DD
  t text := (p_to + 1)::text;
  result jsonb;
begin
  if p_key is null or not exists (select 1 from brief_key where key = p_key) then
    raise exception 'bad key';
  end if;

  with ev as (
    select 'Classic' game, 'Survivor' show, left("timestamp"::text, 10) d, mode, won, null::numeric score, null::int mistakes, null::boolean hint, puzzle, guesses, first_guess
      from solve_events where "timestamp"::text >= f and "timestamp"::text < t
    union all
    select 'Classic', 'Big Brother', left("timestamp"::text, 10), mode, won, null, null, null, puzzle, guesses, first_guess
      from bb_solve_events where "timestamp"::text >= f and "timestamp"::text < t
    union all
    select 'Recall', 'Survivor', left("timestamp"::text, 10), mode, null, score, null, null, puzzle, null, null
      from recall_events where "timestamp"::text >= f and "timestamp"::text < t
    union all
    select 'Recall', 'Big Brother', left("timestamp"::text, 10), mode, null, score, null, null, puzzle, null, null
      from bb_recall_events where "timestamp"::text >= f and "timestamp"::text < t
    union all
    select 'Sandwich', 'Survivor', left("timestamp"::text, 10), mode, won, null, null, null, puzzle, guesses, first_guess
      from sandwich_events where "timestamp"::text >= f and "timestamp"::text < t
    union all
    select 'Sandwich', 'Big Brother', left("timestamp"::text, 10), mode, won, null, null, null, puzzle, guesses, first_guess
      from bb_sandwich_events where "timestamp"::text >= f and "timestamp"::text < t
    union all
    select 'Connections', 'Survivor', left("timestamp"::text, 10), puzzle_type, won, null, mistakes, used_hint, null, null, null
      from connections_events where "timestamp"::text >= f and "timestamp"::text < t
  ),
  wk as (select * from ev where d > (p_to - 7)::text),   -- the report week
  daily as (                                             -- Classic daily answers in the report week
    select show, d, puzzle, count(*) plays, round(avg(guesses), 2) avg_guesses,
           round(100.0 * count(*) filter (where won) / count(*), 1) win_pct,
           row_number() over (partition by show, d order by count(*) desc) rn
    from wk where game = 'Classic' and mode in ('daily', 'daily-giveup', 'bb', 'bb-giveup')
    group by show, d, puzzle
  ),
  fg as (
    select show, first_guess, count(*) n,
           row_number() over (partition by show order by count(*) desc) rn
    from wk where game = 'Classic' and mode in ('daily', 'daily-giveup', 'bb', 'bb-giveup') and first_guess is not null
    group by show, first_guess
  ),
  votes as (                                             -- Survivor Rank daily poll, per Monday week
    select date_trunc('week', day)::date w, anon_id, count(*) n
    from rank_daily_votes where day between p_from and p_to
    group by 1, 2
  )
  select jsonb_build_object(
    'plays', (select coalesce(jsonb_agg(x), '[]') from (
        select game, show, d, mode, count(*) plays, count(*) filter (where won) wins,
               sum(score) score, sum(mistakes) mistakes, count(*) filter (where hint) hints
        from ev group by game, show, d, mode) x),
    'daily', (select coalesce(jsonb_agg(x), '[]') from (select show, d, puzzle, plays, avg_guesses, win_pct from daily where rn = 1) x),
    'firstGuess', (select coalesce(jsonb_agg(x), '[]') from (select show, first_guess, n from fg where rn = 1) x),
    'rankWeeks', (select coalesce(jsonb_agg(x), '[]') from (
        select w as week, count(*) voters, sum(n) votes, count(*) filter (where n > 1) repeat_voters
        from votes group by w) x),
    'boards', (select coalesce(jsonb_agg(x), '[]') from (
        select case when kind ~ '^s[0-9]' then 'season casts' else kind end as kind, count(*) n
        from rank_boards where updated_at >= p_to - 6 and updated_at < p_to + 1
        group by 1) x),
    -- The live weekly puzzle: its Wednesday through the following Monday.
    'liveConnections', (select to_jsonb(x) from (
        select count(*) plays, count(*) filter (where won) wins, sum(mistakes) mistakes, count(*) filter (where used_hint) hints
        from connections_events
        where puzzle_type = 'main' and left("timestamp"::text, 10) between (p_to - 4)::text and (p_to + 1)::text) x),
    'pendingPuzzles', (select count(*) from custom_connections_puzzles where status = 'submitted'),
    'previous', (select to_jsonb(h) from brief_history h where week < p_to - 6 order by week desc limit 1)
  ) into result;
  return result;
end;
$$;

create or replace function brief_save(p_key text, p_week date, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_key is null or not exists (select 1 from brief_key where key = p_key) then
    raise exception 'bad key';
  end if;
  insert into brief_history (week, data) values (p_week, p_data)
  on conflict (week) do update set data = excluded.data;
end;
$$;

grant execute on function weekly_brief(text, date, date) to anon;
grant execute on function brief_save(text, date, jsonb) to anon;
notify pgrst, 'reload schema';
