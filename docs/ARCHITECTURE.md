# Architecture — MEME MASTER

## Decision: Expo React Native + TypeScript + Supabase (single backend)

### Why this stack, in one paragraph
This is a UI-driven quiz/social game, not a physics/3D engine game. 90% of the work is screens, auth, leaderboards, chat, store, admin and moderation — all of which React Native + Supabase do natively, with one codebase for Android + iOS + web. One backend, one auth system, one database, one shared-types package. That is the smallest stack that can actually ship all 20 modes + multiplayer + admin without maintaining 3 separate apps.

### Why NOT Godot (your suggestion, considered seriously)
- Godot is excellent for 2D/3D physics games. MEME MASTER is menus, timers, multiple-choice, images, text, leaderboards and IAP — Godot has no native AdMob, RevenueCat, Google/Apple login, or app-store billing, and its UI system is far slower to build polished mobile screens in.
- Using Godot for gameplay + Flutter/RN for the rest = two apps, two UI systems, duplicated auth/store logic. That is exactly the mixing you asked to avoid.
- Verdict: **no Godot.** Game feel comes from Reanimated + Skia + Lottie (confetti, timers, transitions), which is enough for quiz/puzzle modes. If a true 3D mini-game is ever needed, it is added later as one isolated module, not as the app foundation.

### Why NOT Flutter
- Flutter is a genuine alternative (single codebase, good performance). Rejected for *this* user, not in general: you already have Expo/React Native experience in this workspace (MedLab) and a Next.js + Supabase monorepo (Study Pakistan) — same TypeScript everywhere, same Supabase patterns, no Dart learning curve, no Android SDK + Xcode setup on your Windows laptop for local dev. Expo Go lets you test on your phone in minutes; EAS Build produces the APK/AAB/IPA in the cloud without a Mac.
- If you strongly prefer Flutter, say so — it is a valid swap, but it restarts Stage 1 from zero and loses the shared-code advantage with the admin dashboard.

### Component map
```
Phone (Expo RN) ──► Supabase Auth (Google/Apple/Email)
        │         ──► Postgres + RLS (all game data)
        │         ──► Storage (meme images/audio/video, avatars)
        │         ──► Realtime (rooms, leaderboards, chat)
        │         ──► Edge Functions (score validation, coins, tournaments,
        │              daily challenge, anti-cheat, push triggers)
        ├─► AdMob SDK (banner / interstitial / rewarded)
        ├─► RevenueCat SDK → Play Billing / StoreKit (VIP, coin packs)
        └─► Expo Push (notifications via Edge Function)
Admin (Next.js) ──► Same Supabase project, admin role only (RLS + service role
                     in Edge Functions only — never in browser code)
```

### Server-authoritative scoring (anti-cheat)
- The client NEVER writes its own score/coins. It submits answers + timing to an Edge Function.
- The function checks: session exists, question is live, time limit not exceeded, answer not already submitted, user not rate-limited — then computes score/XP/coins and writes `game_results` + `coin_transactions` in one Postgres transaction.
- Leaderboards read only from server-written rows. Client-side totals are display-only.

### Multiplayer (Stage 3)
- Supabase Realtime channels per room + Postgres `multiplayer_rooms` as source of truth.
- Room state machine: `waiting → playing → finished`; host timeout, disconnect grace (30 s reconnect), duplicate-submission dedupe by `(session_id, question_id, user_id)` unique key.
- 1v1 / 4-player / 8-player tournament: same room model, different `max_players`. No custom socket server to maintain.

### Offline / slow internet
- Design: questions for a started round are cached locally; answers queue and sync when back online. Scores are only finalised server-side, so offline play never mints coins.
- Status (2026-11-30, after Step 6): partially built — `src/services/outbox.ts` queues answers whose submit fails with a network error mid-round (AsyncStorage-backed, deduped by session+question) and flushes them when the next session starts and on the result screen; a synced answer scores once, a duplicate recovers its verdict from the session's game_results row, and one flushed after its 30-second window scores 0 (server clock). A round still cannot START offline (start-session needs the server) — full offline round start needs a server-side deferred-scoring design (Stage 2). See `docs/STAGE1_TEST_GATE.md` gate #7 (PARTIAL).
- Images use progressive loading + local cache; audio/video stream, never auto-download on mobile data.

### Security
- RLS on every table (see DATABASE_SCHEMA.md). `admin_users` role checked in Edge Functions, not in the app.
- Secrets only in Supabase dashboard / EAS Secrets / RevenueCat dashboard. `.env` never committed.
- Rate limiting in Edge Functions (per user + per IP), upload limits (5 MB image, 15 MB video, 10/day/user), virus/moderation queue before any user upload goes public.
- Backups: Supabase PITR on Pro plan; daily `pg_dump` to Storage in Stage 4.

### What is built / not built yet (2026-11-30, Step 6)
Built: Expo app shell + auth/profile screens (Steps 1, 3), shared types/scoring, migrations 0001–0004, 150 seed questions, Edge Functions (submit-answer, grant-daily-reward, delete-account, start-session — code only). Live Supabase project meme-master, ref `owzfpenjxdubaliycufn`, ap-southeast-1: migrations 0001–0004 applied + seed verified live (150 questions / 600 answers, RLS on 16 tables, grants fixed by 0004, REST reads verified with the anon key), redirect URLs `mememaster://**` + `exp://**` allow-listed, anon key in `apps/mobile/.env.local`. Home + Play hub (Step 4) read live categories/modes/question counts; the DB's 10 active modes (incl. true-or-false + speed-round) are authoritative, and the local mode list was reconciled to match. Step 5: the 10 modes play live rounds of 10 shuffled questions from the DB through the shared game shell (instructions, per-question timer from the DB row, free 50/50 hint in Stage 1, server feedback, result screen with Replay + Share). Scoring goes through the designed Edge Function path only — `start-session` then `submit-answer` — with one session per question, because submit_answer_tx measures the time limit from session start. Step 6: Compete tab reads live `leaderboard_entries` (World / Pakistan / Friends; all empty today — correct, no server-scored game exists yet) with your-rank card, loading/error/empty states and pull-to-refresh; polish pass (accessibility roles on buttons/chips/tabs, pull-to-refresh on Home/Play/Compete, stale copy fixed, `useGameStore` level math reconciled to the shared cumulative formula); Stage 1 test gate recorded in `docs/STAGE1_TEST_GATE.md` — several checks BLOCKED on Edge Function deployment and on a real device, one FAIL (no offline answer queue exists). Not built yet: Edge Function deployment (needs a Supabase access token — 4 functions to deploy, incl. start-session), the leaderboard refresh job (boards stay empty even after games are played until it exists), AdMob/RevenueCat accounts, Google/Apple OAuth client IDs, real-device testing, EAS build, any publishing. Known gaps (see the test-gate doc for the full list): no server hint endpoint exists yet (hints are free in Stage 1); submit_answer_tx adds points 1:1 to profiles.xp while packages/shared says 1 XP per 10 points — the RPC's rule is what the server actually writes, and the app displays it; the XP decision is open (options in the test-gate doc, recommendation: align shared to the RPC).
