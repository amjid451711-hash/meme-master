-- ============================================================================
-- MEME MASTER — 0004: table/function grants for anon + authenticated roles
-- Run AFTER 0001–0003 on the live meme-master project (ref owzfpenjxdubaliycufn).
--
-- WHY THIS EXISTS (found 2026-11-30 by live REST test with the anon key):
-- migration 0001 created RLS policies but never issued table-level GRANTs,
-- so every anon/authenticated read failed with 42501 "permission denied
-- for table ..." even though the RLS policies allow it. RLS is the row
-- gate; GRANTs are the table gate — both are needed. Same gap previously
-- found live on Study Pakistan (fixed there with GRANTs).
--
-- Scope mirrors the RLS policies in 0001 exactly — nothing wider:
--   * SELECT on all 16 tables to anon + authenticated (RLS policies still
--     decide WHICH rows each role sees; no policy = no rows).
--   * INSERT/UPDATE only where a policy allows it: users + profiles
--     (update own row), player_progress + player_achievements
--     (insert/update own rows).
--   * NO direct INSERT/UPDATE on game_sessions, game_results,
--     answer_submissions or coin_transactions — by design only the
--     service_role key (Edge Functions) writes those.
--   * EXECUTE on submit_answer_tx + grant_daily_reward_tx to authenticated
--     (both are SECURITY DEFINER with server-side validation; the
--     service_role grants from 0002/0003 are kept as well).
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon, authenticated;

GRANT INSERT, UPDATE ON public.users, public.profiles TO authenticated;
GRANT INSERT, UPDATE ON public.player_progress, public.player_achievements TO authenticated;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

-- NO EXECUTE grant on submit_answer_tx / grant_daily_reward_tx to
-- anon/authenticated — CORRECTED 2026-11-30 (Step 5 review): both RPCs
-- take p_user_id as a parameter and never check auth.uid(), so they must
-- only be called by the service-role Edge Functions (which authenticate
-- the JWT first), exactly as migrations 0002/0003 state. An earlier
-- version of this file granted EXECUTE to authenticated; that grant is
-- revoked live below. The app contains no direct .rpc() calls to them.
REVOKE EXECUTE ON FUNCTION public.submit_answer_tx(uuid, uuid, uuid, uuid, bigint)
  FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.grant_daily_reward_tx(uuid)
  FROM authenticated;
