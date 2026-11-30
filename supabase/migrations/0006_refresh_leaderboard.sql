-- ============================================================================
-- MEME MASTER — Stage 1: leaderboard refresh job (migration 0006)
-- -----------------------------------------------------------------------------
-- Applied live to meme-master (ref owzfpenjxdubaliycufn) 2026-11-30.
--
-- Why this exists: submit_answer_tx writes game_results but never
-- touches leaderboard_entries, so the Compete boards stayed empty
-- forever even after real games were played. This function rebuilds
-- the all-time boards from game_results; pg_cron runs it every
-- 15 minutes (see the schedule step in docs/LIVE_BACKEND_RUNBOOK.md).
--
-- What it refreshes (all-time only, period_start IS NULL):
--   * scope 'world', country_code NULL — every non-banned player,
--     score = SUM(game_results.score) across all their sessions.
--   * scope 'country', country_code = the player's country_code —
--     same totals, ranked per country (the app's Pakistan tab reads
--     scope 'country' + country_code 'PK').
-- Rank is ROW_NUMBER() by total score DESC; ties break by who reached
-- the score first (earliest last game). Banned players are excluded.
-- Weekly / monthly scopes and 'friends' are NOT built here — those
-- are Stage 3 (weekly/monthly need period windows; friends needs a
-- friends system, which does not exist yet).
--
-- The function is SECURITY DEFINER (pg_cron runs it as postgres and
-- it must see every player's game_results regardless of RLS). It is
-- NOT granted to anon/authenticated — only postgres and service_role
-- may call it. It rebuilds by DELETE + INSERT, so re-running it is
-- safe and stale entries (deleted players, banned players) disappear.
-- Returns the number of all-time entries written.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.refresh_leaderboard()
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count int := 0;
BEGIN
  -- Rebuild the all-time boards from scratch.
  DELETE FROM leaderboard_entries WHERE period_start IS NULL;

  -- World board: every non-banned player.
  INSERT INTO leaderboard_entries
    (user_id, scope, country_code, score, rank, period_start)
  SELECT s.user_id, 'world', NULL, s.total_score,
         ROW_NUMBER() OVER (ORDER BY s.total_score DESC, s.last_game_at ASC),
         NULL
    FROM (
      SELECT user_id, SUM(score) AS total_score, MAX(created_at) AS last_game_at
        FROM game_results
       GROUP BY user_id
    ) s
    JOIN users u ON u.id = s.user_id AND NOT u.is_banned;

  -- Country boards: same totals, ranked within each country.
  INSERT INTO leaderboard_entries
    (user_id, scope, country_code, score, rank, period_start)
  SELECT s.user_id, 'country', u.country_code, s.total_score,
         ROW_NUMBER() OVER (
           PARTITION BY u.country_code
           ORDER BY s.total_score DESC, s.last_game_at ASC
         ),
         NULL
    FROM (
      SELECT user_id, SUM(score) AS total_score, MAX(created_at) AS last_game_at
        FROM game_results
       GROUP BY user_id
    ) s
    JOIN users u ON u.id = s.user_id AND NOT u.is_banned
   WHERE u.country_code IS NOT NULL;

  SELECT count(*) INTO v_count
    FROM leaderboard_entries
   WHERE period_start IS NULL;

  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_leaderboard() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.refresh_leaderboard() TO postgres, service_role;

-- pg_cron schedule (run separately in the SQL Editor after enabling the
-- pg_cron extension — see docs/LIVE_BACKEND_RUNBOOK.md §G):
--   SELECT cron.schedule('refresh-leaderboard-alltime', '*/15 * * * *',
--     $$SELECT public.refresh_leaderboard();$$);
