-- Rank consensus cache (Survivor). Run once in the Supabase SQL Editor before launch,
-- after rank_consensus_v2.sql / rank_daily_returnees.sql.
--
-- Why: get_rank_pairs and get_rank_board used to expand every saved ranking on every
-- page view (a 50-item ranking is 1,225 pairs). At launch traffic that grows with
-- every submission. Now both read small precomputed tables that pg_cron refreshes
-- every 10 minutes, so a page view costs the same no matter how many people ranked.
-- Trade-off: a new ranking or daily vote shows up in the consensus within 10 minutes.
-- The daily poll's live split (get_rank_daily) is unchanged and still instant.
--
-- The client copes with the delay: get_rank_board now also returns refreshed_at, and
-- "You vs the tribe" only subtracts your own ranking once the cache includes it.
-- Big Brother (bb_*) functions are untouched and stay live.
--
-- Prerequisite: pg_cron. In Supabase: Database -> Extensions -> enable pg_cron
-- (or the create extension line below, if your role may run it).

create extension if not exists pg_cron;

-- 1. Pair counts per board kind: "hi" was ranked above "lo" n times. Full rankings
--    count every pair they order; each daily vote counts once.
create materialized view if not exists rank_pairs_cache as
  with s as (
    select kind, ranking from rank_boards where cardinality(ranking) >= 10
  ),
  p as (
    select s.kind, a.sn as hi, b.sn as lo
    from s,
         unnest(s.ranking) with ordinality a(sn, pos),
         unnest(s.ranking) with ordinality b(sn, pos)
    where a.pos < b.pos
    union all
    select kind, pick, other from rank_daily_votes
  )
  select kind, hi, lo, count(*)::bigint as n
  from p
  group by kind, hi, lo;

create unique index if not exists rank_pairs_cache_key on rank_pairs_cache (kind, hi, lo);

-- 2. Per-item vote counts (and the old average-position score) per board kind.
create materialized view if not exists rank_board_cache as
  with s as (
    select kind, ranking, cardinality(ranking) as n
    from rank_boards
    where cardinality(ranking) >= 10
  ),
  e as (
    select s.kind, u.sn, (u.pos - 1)::numeric / (s.n - 1) as pct
    from s, unnest(s.ranking) with ordinality as u(sn, pos)
  ),
  t as (
    select kind, count(*)::bigint as total_subs from s group by kind
  )
  select e.kind,
         e.sn as win_season,
         round(avg(e.pct), 4) as avg_pct,
         count(*)::bigint as votes,
         t.total_subs,
         now() as refreshed_at
  from e join t using (kind)
  group by e.kind, e.sn, t.total_subs;

create unique index if not exists rank_board_cache_key on rank_board_cache (kind, win_season);

-- Only the functions below read these; nobody reads them directly.
revoke all on rank_pairs_cache from anon, authenticated;
revoke all on rank_board_cache from anon, authenticated;

-- 3. The two read functions now use the cache. get_rank_board gains refreshed_at,
--    and a changed return type means dropping it first.
create or replace function get_rank_pairs(p_kind text)
returns table (hi integer, lo integer, n bigint)
language sql
security definer
set search_path = public
as $$
  select hi, lo, n from rank_pairs_cache where kind = p_kind;
$$;

drop function if exists get_rank_board(text);
create function get_rank_board(p_kind text)
returns table (win_season integer, avg_pct numeric, votes bigint, total_subs bigint, refreshed_at timestamptz)
language sql
security definer
set search_path = public
as $$
  select win_season, avg_pct, votes, total_subs, refreshed_at
  from rank_board_cache
  where kind = p_kind
  order by avg_pct asc, votes desc;
$$;

grant execute on function get_rank_pairs(text) to anon;
grant execute on function get_rank_board(text) to anon;

-- 4. Refresh both every 10 minutes. "concurrently" keeps them readable during the
--    refresh (needs the unique indexes above). Re-running this file updates the job.
select cron.schedule(
  'rank-consensus-cache',
  '*/10 * * * *',
  $$ refresh materialized view concurrently rank_pairs_cache;
     refresh materialized view concurrently rank_board_cache; $$
);

-- Make the API see the new get_rank_board signature right away.
notify pgrst, 'reload schema';

-- Verify:
-- select * from get_rank_board('seasons') limit 5;           -- has refreshed_at
-- select * from get_rank_pairs('seasons') order by n desc limit 5;
-- select jobname, schedule from cron.job;                     -- rank-consensus-cache
-- select status, start_time from cron.job_run_details order by start_time desc limit 3;
-- Refresh by hand (e.g. right after launch testing):
-- refresh materialized view concurrently rank_pairs_cache; refresh materialized view concurrently rank_board_cache;
--
-- Undo (back to live queries): re-run the get_rank_pairs / get_rank_board definitions
-- from rank_consensus_v2.sql and rank_submissions.sql (drop get_rank_board first),
-- then: select cron.unschedule('rank-consensus-cache');
--       drop materialized view rank_pairs_cache; drop materialized view rank_board_cache;
