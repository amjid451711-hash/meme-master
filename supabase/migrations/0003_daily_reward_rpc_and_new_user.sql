-- ============================================================================
-- MEME MASTER — Stage 1 Step 3: atomic daily reward + new-user trigger
-- (migration 0003)
-- -----------------------------------------------------------------------------
-- Live project: meme-master, ref owzfpenjxdubaliycufn,
-- https://owzfpenjxdubaliycufn.supabase.co, ap-southeast-1, Free plan.
-- Apply AFTER 0001 and 0002, in the Supabase SQL editor
-- (see docs/LIVE_BACKEND_RUNBOOK.md).
--
-- 1. grant_daily_reward_tx(p_user_id) — atomic daily-reward grant.
--    FIXES the known Step 2 caveat: the grant-daily-reward Edge Function
--    used to read the profile, then insert a coin transaction, then
--    update the profile as separate queries, so two concurrent first
--    claims on the same day could both pass the "already claimed" check
--    and mint coins twice. This RPC does everything in ONE transaction
--    and locks the profile row (FOR UPDATE) first, so concurrent calls
--    serialise on the lock: the second call sees last_login_date =
--    today and returns already_claimed = true. The Edge Function now
--    calls this RPC and does no writes of its own.
--    Only the service role may execute it.
--    FIXED 2026-11-30 (found live): SELECT ... INTO sets v_last_balance
--    to NULL when the player has no prior coin transaction, which made
--    v_new_balance NULL and the INSERT violate the NOT NULL constraint
--    on coin_transactions.balance_after. Now COALESCEd back to 0.
--
-- 2. handle_new_user() trigger on auth.users — creates the public
--    users + profiles rows the moment a player signs up, server-side.
--    The app never inserts these rows itself (there is deliberately no
--    INSERT policy for them), so sign-up cannot leave a player without
--    a profile, and the app's username claim is a plain UPDATE.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Atomic daily-reward RPC
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.grant_daily_reward_tx(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile     profiles%ROWTYPE;
  v_today       date := CURRENT_DATE;
  v_yesterday   date := CURRENT_DATE - INTERVAL '1 day';
  v_streak      int;
  v_day_number  int;
  v_coins       int;
  v_xp          int;
  v_new_balance int;
  v_last_balance int := 0;
BEGIN
  -- Lock the profile row first: concurrent grants for the same user
  -- serialise here, which is what makes the claim atomic.
  SELECT * INTO v_profile
    FROM profiles
   WHERE user_id = p_user_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PROFILE_NOT_FOUND';
  END IF;

  -- Already claimed today (UTC calendar date, same boundary as before).
  IF v_profile.last_login_date = v_today THEN
    RETURN jsonb_build_object(
      'already_claimed', true,
      'coins', 0,
      'streak', v_profile.current_streak,
      'day', LEAST(v_profile.current_streak, 7)
    );
  END IF;

  -- Streak: yesterday -> +1, otherwise reset to 1.
  IF v_profile.last_login_date = v_yesterday THEN
    v_streak := COALESCE(v_profile.current_streak, 0) + 1;
  ELSE
    v_streak := 1;
  END IF;
  v_day_number := LEAST(v_streak, 7);

  SELECT coins, xp INTO v_coins, v_xp
    FROM rewards
   WHERE type = 'daily_login'
     AND day_number = v_day_number
     AND is_active = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'REWARD_NOT_CONFIGURED';
  END IF;

  SELECT COALESCE(balance_after, 0) INTO v_last_balance
    FROM coin_transactions
   WHERE user_id = p_user_id
   ORDER BY created_at DESC, id DESC
   LIMIT 1;

  -- SELECT ... INTO assigns NULL when no row is found (a player with no
  -- prior transaction), so COALESCE again — otherwise v_new_balance is
  -- NULL and the INSERT below violates the NOT NULL constraint on
  -- balance_after. (Found live 2026-11-30.)
  v_last_balance := COALESCE(v_last_balance, 0);

  v_new_balance := v_last_balance + v_coins;

  INSERT INTO coin_transactions
    (user_id, amount, balance_after, reason, reference_type, reference_id)
  VALUES
    (p_user_id, v_coins, v_new_balance, 'daily_login', 'reward', NULL);

  UPDATE profiles
     SET coins = v_new_balance,
         xp = xp + v_xp,
         current_streak = v_streak,
         longest_streak = GREATEST(COALESCE(longest_streak, 0), v_streak),
         last_login_date = v_today
   WHERE user_id = p_user_id;

  RETURN jsonb_build_object(
    'already_claimed', false,
    'coins', v_coins,
    'streak', v_streak,
    'day', v_day_number,
    'balance_after', v_new_balance
  );
END;
$$;

REVOKE ALL ON FUNCTION public.grant_daily_reward_tx(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.grant_daily_reward_tx(uuid) TO service_role;

-- ---------------------------------------------------------------------------
-- 2. New-user trigger: auth.users -> public.users + profiles
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (id, username, display_name, avatar_url, locale)
  VALUES (NEW.id, NULL, NULL, NULL, COALESCE(NEW.raw_user_meta_data ->> 'locale', 'en'))
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.profiles (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
