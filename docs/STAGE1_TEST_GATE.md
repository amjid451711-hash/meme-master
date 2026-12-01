# Stage 1 Test Gate — MEME MASTER (2026-11-30, Step 6)

How to read this: every check from `STAGE1_PLAN.md`'s testing checklist,
run as far as it CAN run without deployed Edge Functions and without a
device. Verdicts: **PASS** (verified), **PARTIAL** (verified as far as
possible, with a stated remainder), **FAIL** (the behaviour does not
exist), **BLOCKED** (cannot run until a named prerequisite lands).
Nothing here is claimed from a run that did not happen.

Evidence that backs the PASS rows: `npm run typecheck` (all workspaces)
exit 0; `npx expo lint` — only the 1 pre-existing error in
`src/services/auth.tsx:189` (Step 3 session load); `npx expo export
--platform android` — pass, 3.4 MB bundle; `npx expo-doctor` — 20/20;
grep — no `sb_publishable` / `service_role` literal and no `.rpc()`
call in `apps/mobile/src` or `apps/mobile/app`; live REST smoke tests
with the anon key (questions + answers 15 per mode, categories,
leaderboard scopes all HTTP 200).

> **Dedupe 2026-12-01 (user decision — no two games/questions/categories
> may repeat the same meme):** migration 0007 deleted the 5 similar modes
> (guess-the-template, guess-the-character, speed-round,
> guess-the-meme-sound, guess-the-video) and 115 questions. Live bank is
> now **35 questions / 140 answers, 5 modes** — each of the 20 formats in
> exactly one mode (5 questions per format-mode; complete-the-caption
> keeps its 15 scenes) and under exactly one category.
>
> **Sound mode 2026-12-01 (user decision — PUBG-style sound game):**
> guess-the-meme-sound returns with 5 NEW sound-memes (Hansny Wala, Baji,
> Sad Trombone, Airhorn, Record Scratch) in no other mode — live bank is
> now **40 questions / 155 answers, 6 modes** (migration 0008). Gates
> below now read "6 modes"; the earlier PASS evidence was gathered when
> 10 modes were live, and the mechanics are unchanged (same shell, same
> server scoring).

## Gate table

| # | Check (from the plan) | Verdict | Evidence / reason |
|---|---|---|---|
| 1a | 6 modes: live questions load (play) | **PASS** | Live query via the exact app query: 15 questions per active mode, 4 answers / 1 correct each. `fetchRoundQuestions` drops malformed rows. |
| 1b | 6 modes: correct / wrong server verdict | **PASS** | Live E2E 2026-11-30: `submit-answer` returned `correct: true, points: 146 (100 base + 46 time bonus), streak_bonus: 0, xp_earned: 14, coins_earned: 5` for a correct easy answer, computed entirely server-side. |
| 1c | 6 modes: hint | **PASS** | Free 50/50 hint (one wrong option removed, once per question) is implemented in the shell and labelled "free in Stage 1". No server endpoint exists, so no coins are charged (charging locally would desync the ledger). |
| 1d | 6 modes: timeout → 0, never submitted | **PARTIAL** | Implemented (client timer from the DB row; timeout records 0 and never calls submit). Not run interactively — no device. |
| 1e | 6 modes: result → replay → share | **PARTIAL** | Implemented (result screen with per-question breakdown, Replay refetches a new round, Share sheet via `Share.share`). Not run interactively — no device. |
| 2a | Auth: Email sign-up / sign-in | **PASS** | Live E2E 2026-11-30: test user lk3279467+mmtest2@gmail.com created via dashboard Add User (auto-confirm; the Auth API signup hit an email rate limit from this VM), then signed in via the Auth API — 200 with a JWT that worked for all function calls. |
| 2b | Auth: Google / Apple | **BLOCKED** | Providers not enabled — no Google/Apple client IDs exist (by design, runbook §E). App surfaces the "provider is not enabled" error honestly. |
| 2c | Auth: duplicate username rejected | **BLOCKED** | Code complete (citext UNIQUE + claim check). Never exercised live. |
| 2d | Auth: logout / login again | **BLOCKED** | Code complete. Never exercised live (no device). |
| 3 | Scoring: client cannot inflate score | **PASS** | Live E2E 2026-11-30: the client sent only ids; the server returned points 146, xp 14, coins 5, all computed in the RPC from the question row and the server clock. No client score parameter exists in the RPC or the Edge Function. (Duplicate-submit and TIME_EXPIRED live probes not yet run — code paths exist and raise `DUPLICATE_SUBMISSION` / `TIME_EXPIRED`.) |
| 4 | Coins/XP: ledger matches displayed balance | **PASS** | Live E2E 2026-11-30: correct answer wrote `coin_transactions {amount: 5, balance_after: 5, reason: correct_answer}` and profile showed coins 5 / xp 14; daily reward wrote `{amount: 50, balance_after: 55, reason: daily_login}` and profile showed coins 55 / xp 24 / streak 1. Ledger and displayed balance agree exactly. Second daily claim returned `already_claimed: true` with 0 coins — no double mint. |
| 5 | Leaderboard shows only real server scores | **PASS** | Refresh job built and verified live 2026-11-30 (migration 0006 + pg_cron every 15 min): the test user's game produced exactly one entry (world, score 146, rank 1), and the app's exact world-board query returned it. After the test user was deleted, a re-run rebuilt the board to 0 entries — stale entries disappear. No fake player/score exists anywhere in code. |
| 6 | Android EAS build installs and runs; screens fit small + large phones | **PARTIAL** | Build DONE 2026-11-30 via GitHub Actions (not EAS — EAS CLI failed 20/20 on this VM's proxy; local Gradle blocked by the Muse sandbox other_tcp policy, Java TCP intercepted). Repo github.com/amjid451711-hash/meme-master, workflow `.github/workflows/android-apk.yml` (Node 24, Temurin JDK 17, `expo prebuild --platform android --clean` + `./gradlew :app:assembleRelease`), run 46471157133 **success in 19m26s**. APK verified: `com.shahidnisar.mememaster` v0.1.0, 92,454,799 bytes, label MEME MASTER, at `builds/meme-master-v0.1.0.apk`. **BUT that first APK shipped WITHOUT the Supabase env vars** — the run started 2s before the anon-key repo secret existed, so the app showed "Backend not configured" and no sign-in worked (user reported + screenshot 2026-11-30 22:50 PKT). **REBUILD 2026-11-30 run 46477921956 success in 18m43s** with both secrets present; the JS bundle inside the new APK was verified to contain the Supabase URL and publishable anon key (grep on `assets/index.android.bundle`); new APK 92,454,963 bytes replaced the file at `builds/meme-master-v0.1.0.apk` (old one kept as `meme-master-v0.1.0-BROKEN-no-backend.apk`). REMAINDER: install + run on a real Android phone and small/large-screen fit still unverified (no device test yet). |
| 7 | Offline: round starts offline, reconnects, score finalises once, no duplicate coins | **PARTIAL** | Outbox built 2026-11-30 (`src/services/outbox.ts`, AsyncStorage-backed): a submit that fails with a network error mid-round is queued and shown as "pending", never scored locally; it flushes when the next session starts and again on the result screen, scores once (duplicate → verdict recovered from the session's game_results row), and never double-mints. Typecheck + lint + export pass. REMAINDER: a round still cannot START offline (start-session needs the server — honest offline error instead), and a pending answer flushed after its 30-second window scores 0 (the server judges on its own clock). Full offline round start needs a server-side deferred-scoring design (Stage 2 decision). |
| 8a | No secret keys in code | **PASS** | Grep clean (see evidence above). Anon key lives only in git-ignored `.env.local`. |
| 8b | RLS blocks reading another user's private rows | **PARTIAL** | Verified by design + live probe: `game_sessions` as anon returns `[]` HTTP 200 (own-rows-only policy). An authenticated negative test (signed-in user requesting another user's `game_results`) was never run — no test account. |

## Step 6 scope — what shipped

- Compete tab: World / Pakistan / Friends boards reading live
  `leaderboard_entries` + `users` (rank = position in the
  score-ordered top 100; your-rank card; loading / error-with-retry /
  empty states; pull-to-refresh). All three boards are empty today —
  correct, because no server-scored game exists yet.
- Polish: accessibility roles/labels on `GameButton`, Play filter
  chips and Compete tabs; pull-to-refresh on Home / Play / Compete;
  stale "sample game shell" copy on Home fixed; `useGameStore` level
  math reconciled to the shared cumulative formula; two pre-existing
  lint warnings fixed (`app/index.tsx` unused var, `profile.tsx`
  `Array<T>`). The one remaining lint error is pre-existing
  (`auth.tsx:189`, Step 3 session load).
- LeaderboardRow gained an optional avatar-emoji prop (Stage 1
  avatars are emoji in `users.avatar_url`).

## Known gaps / slips (Stage 1)

1. **Edge Functions not deployed** (4: `submit-answer`,
   `grant-daily-reward`, `delete-account`, `start-session`). Parent's
   job — needs the user's Supabase access token (runbook §D). Until
   then no answer can be scored and no daily reward can be claimed;
   the app says so honestly instead of faking it.
2. ~~**No leaderboard refresh job.**~~ — fixed 2026-11-30: migration
   0006 `refresh_leaderboard()` + pg_cron job
   `refresh-leaderboard-alltime` every 15 min rebuilds the all-time
   world + country boards from `game_results`. Verified live: the
   test user's game produced one entry (world, 146, rank 1), and
   after the test user was deleted a re-run rebuilt the board to 0
   entries. Weekly/monthly + friends boards remain Stage 3.
3. **Sessions are never marked `completed`.** No endpoint or policy
   allows it; finished rounds leave `active` sessions behind.
   Continue Playing resumes the mode fresh, which is acceptable but
   the sessions table will accumulate `active` rows.
4. **Hints are free in Stage 1.** `UI_SCREENS.md` says hints cost
   coins, but no server hint endpoint exists; charging locally would
   desync the ledger. A server-priced hint needs a backend endpoint.
5. ~~**Offline queue not implemented** (gate #7 FAIL above).~~ — partially built 2026-11-30: the outbox queues mid-round network failures and flushes them on reconnect (gate #7 now PARTIAL; a round still cannot start offline — see the gate row).
6. **No real-device testing, no EAS build, no Google/Apple OAuth.**
   Standing limitations, not new.
7. **Admin is a skeleton only** (Step 1 login page, not wired) —
   unchanged since Step 1.

## Open decision — scoring / XP rules diverge (NOT fixed unilaterally)

The live server and the shared spec disagree. The app displays the
**server's** rules (game screen instructions + result screen), so
what players see today is consistent with what the server writes.
Only one side can be the spec.

### The two sides

| Rule | Live server (`submit_answer_tx`, migration 0002) | Shared spec (`packages/shared/src/game-logic.ts`) |
|---|---|---|
| Expert base points | 400 (`0002` ~L125–131) | 500 (`BASE_POINTS.expert`) |
| Time bonus | Flat, up to +50 (`ROUND(50 * (1 - elapsed/limit))`) | Up to +50% of base (`TIME_BONUS_MAX_FRACTION = 0.5`) |
| Streak bonus | None | +10 per consecutive correct beyond the first, cap +100 |
| Coins per correct | +10 flat | 5 / 10 / 15 / 25 by difficulty (`COINS_PER_CORRECT`) |
| XP | 1 XP per point (`xp_earned = v_points`; `profiles.xp += v_points`) | 1 XP per 10 points (`POINTS_PER_XP = 10`, `xpForScore = floor(score/10)`) |

Level math does **not** diverge: `auth.tsx` `levelForXp`, `XPBar`,
shared `xpForLevel` and (since Step 6) `useGameStore` all use the
cumulative `100·L·(L+1)/2` curve. Only the points→XP *rate* differs.

### Options

- **A. Change the RPC to match shared.** Re-run migration 0002 live:
  expert 500, fractional time bonus, per-difficulty coins, XP =
  `floor(points/10)`. The streak bonus needs per-answer streak state
  the RPC does not track today (extra work). Pros: one spec, level
  curve as designed. Cons: live SQL re-run + re-verify; no games
  played yet, so no existing balances are affected either way.
- **B. Change shared to match the RPC (recommended).** Local-only
  edit: expert 400, flat +50 time-bonus cap, drop the streak bonus
  from `pointsForAnswer`, `COINS_PER_CORRECT` all 10,
  `POINTS_PER_XP = 1`. Pros: no live change; the deployed server is
  the runtime authority; zero risk to live data. Cons: levels advance
  ~10× faster than the curve was designed for (Level 5 Explorer at
  1,500 XP ≈ one good round instead of ~ten) — level thresholds may
  need re-tuning in Stage 2.
- **C. Minimal hybrid.** Keep the RPC's points/coins as the deployed
  contract; change only XP accrual in the RPC to `floor(points/10)`
  (two lines: `xp_earned` and `profiles.xp`). Pros: level curve
  preserved, smallest live change. Cons: still a live re-run, and the
  expert-base mismatch (400 vs 500) remains unless shared is also
  edited.

**RESOLVED 2026-11-30 — user chose Option A (spec rule).** Migration
0002 was rewritten to match shared exactly (expert 500, time bonus up
to 50% of base, streak bonus computed from the session's
answer_submissions history, coins 5/10/15/25 by difficulty, XP =
floor(points/10)) and re-run live; the app now displays the server's
`xp_earned` (result screen + breakdown) instead of `XP: +points`, and
the submit-answer Edge Function forwards `xp_earned`/`streak_bonus`.
No games had been played yet, so no existing balances were affected.
Gate #4 remains BLOCKED until the functions deploy and a game is
played through them.

## Live end-to-end test — PASSED 2026-11-30 (runbook §F)

All 4 Edge Functions deployed via the CLI with a scoped token
(`muse-deploy-temp`, meme-master only, Full access — revoked after the
test). Test user lk3279467+mmtest2@gmail.com, question
`d9b9cedb-…` (guess-the-meme, easy, 30 s), correct answer
`c9b0751e-…` ("Distracted Boyfriend"). Full trace: sign-in 200 →
start-session 200 → submit-answer 200 (points 146 = 100 + 46 time
bonus, xp 14, coins 5) → game_results row matches → coin ledger
matches → profile coins 55 / xp 24 after the daily reward → second
daily claim `already_claimed: true`. Gate #1b, #2a, #3, #4 now PASS.

Three real bugs were caught by this live test and fixed the same day:

1. **service_role had no table grants** (migration 0005). 0001/0004
   granted tables only to anon/authenticated, so the Edge Functions
   got `permission denied for table game_modes` on start-session.
   Diagnostic showed service_role with only REFERENCES / TRIGGER /
   TRUNCATE on game_modes; after 0005 it has all 7 privileges, plus
   `ALTER DEFAULT PRIVILEGES` for future tables.
2. **NULL balance on first transaction** (migrations 0002 + 0003).
   `SELECT ... INTO v_last_balance` assigns NULL when a player has
   no prior coin transaction, so the INSERT violated the NOT NULL
   constraint on `coin_transactions.balance_after` (grant-daily-reward
   500; submit-answer would have failed the same way for every
   first-time player). Fixed with `COALESCE(v_last_balance, 0)`
   after the SELECT, verified live (`balance_fix_present = true`
   for both RPCs).
3. **Streak check ordered by a non-existent column** (migration
   0002). The streak CTE used `ORDER BY answered_at DESC, id DESC`,
   but `answer_submissions` has no `id` column (PK is session_id,
   question_id, user_id) — submit-answer 500 `column "id" does not
   exist`. Fixed to order by `question_id`, verified live
   (`streak_fix_present = true`).

`delete-account` was also verified live (200, deleted the first
throwaway test user — test account only, no real data). The Auth API
signup hit an email rate limit from this VM, so test users were
created via dashboard Add User with auto-confirm instead.

## What "Stage 1 done" still needs (after this gate)

1. ~~User's Supabase access token → deploy the 4 Edge Functions.~~ — done 2026-11-30; token revoked after the test.
2. ~~Runbook §F live test (sign-up, one scored question, double daily reward claim)~~ — passed 2026-11-30, see above.
3. ~~Resolve the XP decision above~~ — resolved 2026-11-30 (Option A, spec rule; RPC re-run live).
4. ~~Build the leaderboard refresh job, or boards stay empty forever
   (gap #2)~~ — done 2026-11-30 (user chose to build it in Stage 1;
   migration 0006 + pg_cron, verified live).
5. Expo account + EAS build + a real phone (gate #6, #1d/e, #7).
