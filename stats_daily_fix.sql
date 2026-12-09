-- get_daily_stats scanned every daily solve ever logged and hit the anon statement
-- timeout (57014). The page only shows the last 7 days, so read only those: the
-- (mode, created_at) index from stats_revamp.sql makes that quick.
-- Same output as before. Safe to re-run. Run in the Supabase SQL Editor.
create or replace function public.get_daily_stats()
returns json
language sql
security definer
set search_path = public
set statement_timeout = '30s'
as $$
  with daily_agg as (
    select
      (created_at at time zone 'America/New_York')::date as et_day,
      puzzle,
      round(avg(guesses)::numeric, 2) as avg_guesses,
      count(*) as solve_count,
      row_number() over (partition by (created_at at time zone 'America/New_York')::date
                         order by count(*) desc) as rn
    from solve_events
    -- 9 days, so the 7 newest Eastern days are all complete.
    where mode = 'daily' and won and created_at >= now() - interval '9 days'
    group by 1, puzzle
  ),
  top_per_day as (
    select * from daily_agg where rn = 1
  )
  select json_build_object(
    'today', (
      select json_build_object('puzzle', puzzle, 'avg_guesses', avg_guesses, 'solve_count', solve_count)
      from top_per_day order by et_day desc limit 1
    ),
    'last_seven', (
      select json_agg(row_to_json(t))
      from (select et_day as day, puzzle, avg_guesses, solve_count
            from top_per_day order by et_day desc limit 7) t
    )
  );
$$;

-- Verify: select get_daily_stats();
