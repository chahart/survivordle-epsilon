-- Which season cast boards exist, for the "Cast boards" chooser (/rank/consensus/casts).
-- One tiny read of the 10-minute cache (rank_consensus_cache.sql): kind 's50' and how many
-- rankings it has. Run once in the Supabase SQL Editor. Survivor only; Big Brother has no equivalent yet.

create or replace function get_rank_cast_kinds()
returns table (kind text, total_subs bigint)
language sql
security definer
set search_path = public
as $$
  select distinct kind, total_subs from rank_board_cache where kind ~ '^s[0-9]{1,3}$';
$$;

grant execute on function get_rank_cast_kinds() to anon;

-- Verify: select * from get_rank_cast_kinds();
