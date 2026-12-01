# Live Backend Runbook — MEME MASTER (Step 3)

Live project (already created — do NOT create another):
- **Project:** meme-master
- **Ref:** `owzfpenjxdubaliycufn`
- **URL:** https://owzfpenjxdubaliycufn.supabase.co
- **Region:** ap-southeast-1 (Singapore), **Plan:** Free
- **Account:** lk3279467@gmail.com, signed in already in the cloud browser
  profile "Supabase Meme Master" (browser-task:b19dce13-5d05-54b5-bddd-8129c396320b)

Do NOT touch the other project in that account (`oygpopmfxgtprmvxwyzb`,
the signup default) and do NOT touch the old account
(amjid45179@gmail.com) or its projects. Do NOT pause/delete/upgrade anything.

A generic subagent cannot operate the live browser — the steps below are
for the parent agent (which can use the browser) to run in that signed-in
window. Nothing below contains a secret; keys are only ever copied from
the dashboard into `.env.local`, never into chat or committed files.

## A. Get the anon (public) key — no other key
1. In the signed-in window, open the meme-master project dashboard:
   https://supabase.com/dashboard/project/owzfpenjxdubaliycufn
2. Project Settings → API → copy the **anon `public`** key.
   Never copy the **service_role** key into the app, a file, or chat.
3. In `apps/mobile/`, create `.env.local` (git-ignored — check `.gitignore`
   covers `.env*`):
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://owzfpenjxdubaliycufn.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon public key from the dashboard>
   ```
   The `.env.example` files already carry the live URL with a placeholder key.

## B. Run the migrations (SQL Editor, in order)
In the same dashboard: SQL Editor → New query, paste the whole file, Run.
Do them in order, one at a time, and confirm each reports success:
1. `supabase/migrations/0001_core.sql` — 16 tables, RLS on all 16, seeds
   (12 categories, 20 game modes, daily-login rewards).
   Fixed in Step 3: `questions` now has the `is_approved` column its RLS
   policy references (the Step 2 version would have failed here).
2. `supabase/migrations/0002_submit_answer_rpc.sql` — `submit_answer_tx`.
3. `supabase/migrations/0003_daily_reward_rpc_and_new_user.sql` —
   `grant_daily_reward_tx` (atomic daily reward) + `handle_new_user`
   trigger (creates public `users` + `profiles` rows on sign-up).
4. `supabase/migrations/0004_grants.sql` — table grants for
   anon/authenticated (0001 created RLS policies but no GRANTs, so
   even public reads failed with 42501 until this ran).
5. `supabase/migrations/0005_service_role_grants.sql` — the same
   grants for service_role, plus `ALTER DEFAULT PRIVILEGES` so future
   tables are covered. Without this the Edge Functions fail with
   `permission denied for table ...` (found live 2026-11-30:
   start-session 500). Re-run 0005 after any migration that creates
   a new table, if the defaults were ever reset.

Live-test fixes (2026-11-30, all re-run and verified in the SQL
Editor): the NULL-balance bug in 0002/0003 (`SELECT ... INTO` sets
`v_last_balance` to NULL for a player with no prior transaction —
now `COALESCE`d to 0) and the streak CTE in 0002 ordering by
`answer_submissions.id`, which does not exist (now orders by
`question_id`). See `docs/STAGE1_TEST_GATE.md` for the full trace.

## C. Load + verify the 150 seed questions
1. From the same API page, copy the **service_role** key for this one
   command only (terminal env var — never paste it into chat or a file).
2. From the repo root:
   ```
   SUPABASE_URL=https://owzfpenjxdubaliycufn.supabase.co \
   SUPABASE_SERVICE_ROLE_KEY=<service-role key> \
   node supabase/seed/load_seed.mjs
   ```
   Expect: `inserted=150 skipped=0 failed=0`. The loader marks the
   initial batch `is_approved = true` because it is the admin-reviewed
   Stage 1 seed set; future community submissions must load with
   `is_approved = false` and be approved in admin.
3. Run `supabase/seed/verify_seed.sql` in the SQL Editor. Expected:
   150 questions, 600 answers, 15 per Stage-1 mode, 50 per difficulty,
   all 12 categories covered, 150 visible (active AND approved), zero
   rows from the integrity check, 16 tables with RLS enabled.

## D. Deploy the Edge Functions (needs a Supabase access token)
The dashboard has no "deploy function" button — deployment is via the
Supabase CLI, which needs an access token the user creates:
1. Dashboard → Account → Access Tokens → Generate new token
   (name it e.g. `muse-deploy-temp`, revoke it after use).
2. In a terminal:
   ```
   npx supabase login            # paste the token when prompted
   npx supabase link --project-ref owzfpenjxdubaliycufn
   npx supabase functions deploy submit-answer grant-daily-reward delete-account start-session
   ```
   `start-session` is the fourth function (added in Stage 1 Step 5): the
   app cannot insert into `game_sessions` (migration 0001 gives
   `authenticated` no INSERT policy there by design), so a round can only
   start through this service-role function. It creates one session per
   question — submit_answer_tx measures the time limit from
   `session.started_at`, so one session per round would make every
   question after the first TIME_EXPIRED (see the function's header
   comment). Deploy all four together; the app calls start-session
   first, then submit-answer per answer, and shows a clear
   "service not deployed yet" message until they exist.
3. In the dashboard, check Functions → each function shows Deployed, and
   confirm the functions have `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY`
   available (Supabase injects these automatically for Edge Functions).

## E. Auth providers (OAuth — not yet configured, by design)
- Email sign-in works with no extra setup.
- Google / Apple buttons in the app call Supabase OAuth (PKCE). Until the
  providers are enabled they return a clear "provider is not enabled"
  error in the app — they are NOT faked as working.
- To enable them, in Auth → Providers, add the real Google OAuth client
  ID/secret (Google Cloud Console) and Apple client ID/key (Apple
  Developer). Those credentials do not exist yet — do NOT invent them.
- Redirect URLs to allow-list in Auth → URL Configuration:
  `mememaster://**` and `exp://**` (Expo Go uses the exp:// form).

## F. Live test (at least one real end-to-end check)
1. Run the app (Expo Go / dev build) with `.env.local` set, sign up a
   test user with email, pick a username — confirm a `users` +
   `profiles` row appears (trigger, migration 0003).
2. Play one question through the submit-answer Edge Function and confirm
   in the SQL Editor that a `game_results` row and (on a correct answer)
   a `coin_transactions` row were written server-side.
3. Claim the daily reward twice in a row — the second claim must return
   `already_claimed: true` and must NOT mint coins twice (migration 0003).

## G. Leaderboard refresh job (migration 0006 + pg_cron)
1. Run `supabase/migrations/0006_refresh_leaderboard.sql` in the SQL
   Editor — creates `refresh_leaderboard()`, which rebuilds the
   all-time boards (scope 'world' + per-country rows) from
   `game_results`. All-time only; weekly/monthly and friends are
   Stage 3.
2. Enable the pg_cron extension: `CREATE EXTENSION IF NOT EXISTS
   pg_cron;` in the SQL Editor (if the editor errors, enable it from
   Dashboard → Database → Extensions instead).
3. Schedule it every 15 minutes:
   `SELECT cron.schedule('refresh-leaderboard-alltime', '*/15 * * * *', $$SELECT public.refresh_leaderboard();$$);`
   Verify with `SELECT jobid, jobname, schedule, active FROM cron.job
   WHERE jobname = 'refresh-leaderboard-alltime';`
4. Run it once by hand to populate the boards immediately:
   `SELECT public.refresh_leaderboard();` — returns the number of
   all-time entries written. Verify the rows:
   `SELECT user_id, scope, country_code, score, rank, period_start
   FROM leaderboard_entries ORDER BY scope, rank;`
   Re-running it is safe (DELETE + INSERT rebuild); if the pg_cron
   defaults are ever reset, re-run 0006 and step 3.

## Still missing after this runbook
- Real-device testing (no device/emulator on this VM).
- Google/Apple OAuth client IDs (see E).
- EAS build / Play Store / App Store (Stage 4).

## H. Dedupe (2026-12-01) — migration 0007
User decision: no two games, questions or categories may repeat the same
meme. `supabase/migrations/0007_dedupe_modes_questions_categories.sql`
(paste the whole file in the SQL Editor, same window as §B):
1. Deletes the 5 similar modes' questions + the 40 questions whose format
   now lives in a different kept mode (answers cascade).
2. Sets one category per format/scene (explicit kept-question ids).
3. Deletes the 5 mode rows from `game_modes` (status only allows
   active/coming_soon, and coming_soon would still show them as cards).
Repo files updated to match: `supabase/seed/seed_questions.json` +
`seed_questions.sql` (35 questions, same ids), `apps/mobile/src/data/modes.ts`
(5 entries), game-screen instructions (no "10 questions" claim).
Verify after running (the migration's own SELECTs): **questions 35,
answers 140, active modes 5**; per-mode counts 5/5/5/5/15.

## I. Sound mode (2026-12-01) — migration 0008
User decision: PUBG-style sound game — a meme sound plays, 3 meme options.
`supabase/migrations/0008_sound_mode.sql` (paste the whole file in the SQL
Editor, same window as §B):
1. Re-adds the `guess-the-meme-sound` mode row (deleted by 0007).
2. Inserts 5 sound questions + 15 answers (deterministic UUIDv5 ids, same
   as `supabase/seed/seed_questions.sql` — ON CONFLICT DO NOTHING).
App side: `expo-audio` (~58.0.12, `npx expo install expo-audio`) +
`src/data/memeSounds.ts` (sound + photo map) + `src/components/SoundPlayer.tsx`
(auto-plays per question, replay button, playsInSilentMode) — wired in
`app/game/[mode].tsx` (sound player replaces the picture; options show the
meme's photo). Sounds are real CC0 recordings or generated speech, photos
real stock — see `apps/mobile/assets/sounds/SOURCES.md`.
Verify after running (the migration's own SELECTs): **questions 40,
answers 155, active modes 6**; per-mode counts 5/5/5/5/15/5.
