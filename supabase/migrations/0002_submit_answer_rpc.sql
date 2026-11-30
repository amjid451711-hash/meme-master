-- ============================================================================
-- MEME MASTER — Stage 1 Step 2: submit_answer_tx RPC (migration 0002)
-- -----------------------------------------------------------------------------
-- Applied live to meme-master (ref owzfpenjxdubaliycufn) 2026-11-30.
-- FIXED 2026-11-30 (user chose the spec rule): scoring now matches
-- packages/shared/src/game-logic.ts exactly — expert 500, time bonus up
-- to 50% of base, streak bonus, coins by difficulty, 1 XP per 10 points.
-- FIXED 2026-11-30 (found live): SELECT ... INTO sets v_last_balance
-- to NULL when the player has no prior coin transaction, which made
-- v_new_balance NULL and the INSERT violate the NOT NULL constraint on
-- coin_transactions.balance_after. Now COALESCEd back to 0.
-- FIXED 2026-11-30 (found live): the streak CTE ordered by
-- answer_submissions.id, which does not exist (PK is
-- session_id, question_id, user_id) — now orders by question_id.
--
-- Purpose: make answer submission atomic. The submit-answer Edge Function
-- calls this ONE function (via the service-role client) instead of issuing
-- many separate writes, so a submission can never half-apply (e.g. a score
-- written but no coin transaction, or a duplicate answer slipping through
-- a race between two requests).
--
-- What it does, in a single transaction:
--   1. Locks the session row (FOR UPDATE) and verifies it belongs to the
--      caller and is still `active` — otherwise raises an exception.
--   2. Verifies the question is active and the answer belongs to it.
--   3. Duplicate check: (session_id, question_id, user_id) already in
--      answer_submissions -> raises exception 'DUPLICATE_SUBMISSION'.
--   4. Time-limit check using SERVER time: elapsed = now() - started_at.
--      If elapsed > question.time_limit_sec -> raises 'TIME_EXPIRED'.
--      (The client's answered_at_ms is accepted for logging only; the
--      server clock decides. A client-supplied score is never accepted —
--      there is no score parameter at all.)
--   5. Scores server-side, exactly per packages/shared/src/game-logic.ts:
--      base by difficulty (easy 100 / medium 200 / hard 300 / expert 500)
--      + time bonus up to 50% of base, scaled by remaining time
--      + streak bonus +10 per consecutive correct answer beyond the
--      first, capped at +100 (only when the answer is correct).
--      Coins per correct answer by difficulty (easy 5 / medium 10 /
--      hard 15 / expert 25). XP is 1 per 10 points, rounded down.
--   6. Inserts answer_submissions, upserts game_results
--      (one row per session+user, see game_results_session_user index),
--      and — only when correct — inserts a coin transaction and
--      updates the profiles coins/xp display cache from the ledger.
--   7. Returns jsonb { correct, points, time_bonus, streak_bonus,
--      xp_earned, total_score, coins_earned, correct_count, total_count }.
--
-- Errors are raised as exceptions with a machine-readable message prefix
-- (SESSION_NOT_FOUND / SESSION_NOT_ACTIVE / QUESTION_NOT_FOUND /
-- QUESTION_NOT_ACTIVE / ANSWER_NOT_FOUND / DUPLICATE_SUBMISSION /
-- TIME_EXPIRED). The Edge Function maps these to HTTP status codes.
-- Only the service_role may execute it (Edge Functions call it with the
-- service-role key); it is NOT granted to anon/authenticated.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.submit_answer_tx(
  p_session_id     uuid,
  p_question_id    uuid,
  p_answer_id      uuid,
  p_user_id        uuid,
  p_answered_at_ms bigint DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session      game_sessions%ROWTYPE;
  v_question     questions%ROWTYPE;
  v_is_correct   boolean;
  v_base_points  int;
  v_time_bonus   int := 0;
  v_streak       int := 0;
  v_streak_bonus int := 0;
  v_points       int := 0;
  v_coins        int := 0;
  v_xp           int := 0;
  v_elapsed_sec  numeric;
  v_last_balance int := 0;
  v_new_balance  int;
  v_result       game_results%ROWTYPE;
BEGIN
  -- 1. Session must exist, belong to the caller, and still be active.
  SELECT * INTO v_session
    FROM game_sessions
   WHERE id = p_session_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SESSION_NOT_FOUND';
  END IF;
  IF v_session.user_id <> p_user_id THEN
    RAISE EXCEPTION 'SESSION_NOT_FOUND';
  END IF;
  IF v_session.status <> 'active' THEN
    RAISE EXCEPTION 'SESSION_NOT_ACTIVE';
  END IF;

  -- 2. Question must exist and be active; answer must belong to it.
  SELECT * INTO v_question
    FROM questions
   WHERE id = p_question_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'QUESTION_NOT_FOUND';
  END IF;
  IF NOT v_question.is_active THEN
    RAISE EXCEPTION 'QUESTION_NOT_ACTIVE';
  END IF;

  SELECT is_correct INTO v_is_correct
    FROM answers
   WHERE id = p_answer_id
     AND question_id = p_question_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ANSWER_NOT_FOUND';
  END IF;

  -- 3. Duplicate submission guard (also enforced by the
  --    answer_submissions PRIMARY KEY, this is the friendly error path).
  IF EXISTS (
    SELECT 1 FROM answer_submissions
     WHERE session_id = p_session_id
       AND question_id = p_question_id
       AND user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'DUPLICATE_SUBMISSION';
  END IF;

  -- 4. Time-limit check on the SERVER clock. p_answered_at_ms is accepted
  --    for logging only and never trusted for the decision.
  v_elapsed_sec := EXTRACT(EPOCH FROM (now() - v_session.started_at));
  IF v_elapsed_sec > v_question.time_limit_sec THEN
    RAISE EXCEPTION 'TIME_EXPIRED';
  END IF;

  -- 5. Server-side scoring, exactly per packages/shared/src/game-logic.ts.
  --    No client-supplied score is accepted.
  v_base_points := CASE v_question.difficulty
    WHEN 'easy'   THEN 100
    WHEN 'medium' THEN 200
    WHEN 'hard'   THEN 300
    WHEN 'expert' THEN 500
    ELSE 100
  END;

  -- Current consecutive-correct streak in this session BEFORE this
  -- answer: the leading correct rows in reverse time order.
  -- NOTE: answer_submissions has NO surrogate id column (its PK is
  -- session_id, question_id, user_id), so the tiebreak must use
  -- question_id — ordering by id fails with 'column "id" does not
  -- exist'. (Found live 2026-11-30.)
  WITH ordered AS (
    SELECT is_correct,
           sum(CASE WHEN is_correct THEN 0 ELSE 1 END)
             OVER (ORDER BY answered_at DESC, question_id DESC ROWS UNBOUNDED PRECEDING)
             AS wrongs_before
      FROM answer_submissions
     WHERE session_id = p_session_id
       AND user_id = p_user_id
  )
  SELECT count(*) INTO v_streak FROM ordered WHERE wrongs_before = 0;

  IF v_is_correct THEN
    -- Time bonus: up to 50% of base, scaled linearly by remaining time.
    v_time_bonus := GREATEST(
      0,
      ROUND(v_base_points * 0.5 * (1 - v_elapsed_sec / GREATEST(v_question.time_limit_sec, 1)))::int
    );
    -- Streak bonus: +10 per consecutive correct answer beyond the first,
    -- capped at +100. v_streak is the run before this answer, so the new
    -- run length is v_streak + 1 and the bonus is v_streak * 10.
    v_streak_bonus := LEAST(v_streak * 10, 100);
    v_points := v_base_points + v_time_bonus + v_streak_bonus;
    -- Coins per correct answer, by difficulty.
    v_coins := CASE v_question.difficulty
      WHEN 'easy'   THEN 5
      WHEN 'medium' THEN 10
      WHEN 'hard'   THEN 15
      WHEN 'expert' THEN 25
      ELSE 10
    END;
  ELSE
    v_points := 0;
    v_time_bonus := 0;
    v_streak_bonus := 0;
    v_coins := 0;
  END IF;

  -- XP: 1 per 10 points, rounded down (integer division).
  v_xp := v_points / 10;

  -- 6a. Record the submission.
  INSERT INTO answer_submissions
    (session_id, question_id, user_id, answer_id, is_correct, answered_at)
  VALUES
    (p_session_id, p_question_id, p_user_id, p_answer_id, v_is_correct,
     COALESCE(to_timestamp(p_answered_at_ms / 1000.0), now()));

  -- 6b. Upsert the per-session result row (server-written only).
  INSERT INTO game_results
    (session_id, user_id, score, correct_count, total_count, xp_earned, coins_earned)
  VALUES
    (p_session_id, p_user_id, v_points,
     CASE WHEN v_is_correct THEN 1 ELSE 0 END, 1,
     v_xp, v_coins)
  ON CONFLICT (session_id, user_id) DO UPDATE SET
    score         = game_results.score + EXCLUDED.score,
    correct_count = game_results.correct_count + EXCLUDED.correct_count,
    total_count   = game_results.total_count + 1,
    xp_earned     = game_results.xp_earned + EXCLUDED.xp_earned,
    coins_earned  = game_results.coins_earned + EXCLUDED.coins_earned
  RETURNING * INTO v_result;

  -- 6c. Coins (by difficulty) only when correct. balance_after is
  --     computed from the latest ledger row (the ledger is the truth;
  --     profiles.coins is a cache of it).
  IF v_is_correct THEN
    SELECT COALESCE(balance_after, 0) INTO v_last_balance
      FROM coin_transactions
     WHERE user_id = p_user_id
     ORDER BY created_at DESC, id DESC
     LIMIT 1;

    -- SELECT ... INTO assigns NULL when no row is found (a player with
    -- no prior transaction), so COALESCE again — otherwise v_new_balance
    -- is NULL and the INSERT below violates the NOT NULL constraint on
    -- balance_after. (Found live 2026-11-30 via grant-daily-reward.)
    v_last_balance := COALESCE(v_last_balance, 0);

    v_new_balance := v_last_balance + v_coins;

    INSERT INTO coin_transactions
      (user_id, amount, balance_after, reason, reference_type, reference_id)
    VALUES
      (p_user_id, v_coins, v_new_balance, 'correct_answer', 'game_session', p_session_id);

    UPDATE profiles
       SET coins = v_new_balance,
           xp    = xp + v_xp
     WHERE user_id = p_user_id;
  ELSE
    UPDATE profiles
       SET xp = xp + 0
     WHERE user_id = p_user_id;
  END IF;

  -- 7. Return the outcome to the Edge Function.
  RETURN jsonb_build_object(
    'correct',       v_is_correct,
    'points',        v_points,
    'time_bonus',    v_time_bonus,
    'streak_bonus',  v_streak_bonus,
    'xp_earned',     v_xp,
    'total_score',   v_result.score,
    'coins_earned',  v_coins,
    'correct_count', v_result.correct_count,
    'total_count',   v_result.total_count
  );
END;
$$;

-- Only the service role (Edge Functions) may call this. App clients must go
-- through the submit-answer Edge Function, never call the RPC directly.
REVOKE ALL ON FUNCTION public.submit_answer_tx(uuid, uuid, uuid, uuid, bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_answer_tx(uuid, uuid, uuid, uuid, bigint) TO service_role;
