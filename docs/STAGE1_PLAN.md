# STAGE 1 Implementation Plan — Core MVP (4–6 weeks)

**Do not start until you approve this plan.** Steps run in order; each step is tested before the next.

## Step 0 — Accounts & setup (you, 1 day)
- Create Supabase (free) + Expo accounts. Share nothing secret in chat — Muse connects via the normal secure flow.
- Confirm: app name "MEME MASTER" is free on Play/App Store (search both stores), and confirm brand colours/fonts you like (or approve the palette in UI_SCREENS.md).

## Step 1 — Monorepo + app shell (Week 1)
- `apps/mobile`: Expo SDK (latest stable) + TypeScript, ESLint/Prettier, navigation (Expo Router), theme (light/dark), Bottom Nav (6 tabs), Splash + Onboarding.
- `packages/shared`: types + scoring/XP/level logic + i18n skeleton (EN/UR/Roman Urdu).
- `apps/admin`: Next.js skeleton (login only in Stage 1).

## Step 2 — Backend core (Week 1–2)
- Supabase project, migrations for: users, profiles, meme_categories, memes, questions, answers, game_modes, game_sessions, game_results, player_progress, achievements, rewards, coin_transactions, leaderboard_entries.
- RLS policies + Edge Function `submit-answer` (server-side scoring) + `grant-daily-reward`.
- Seed: 12 categories, 20 game modes (10 active, 10 Coming Soon), 150 questions across Easy/Medium/Hard — **original/licensed content only**. You approve the seed list before it goes in.

## Step 3 — Auth + Profile (Week 2)
- Google + Apple + Email login, username uniqueness, avatar picker, level/XP bar (L1 Beginner → L5 Explorer → L10 Expert → L20 Master → L50 Legend → L100 God), stats, settings/privacy, daily streak.

## Step 4 — Home + Play hub (Week 2–3)
- Home: all 18 sections from your brief, with search, notifications (placeholder list fed by real `notifications` table, empty state if none), coin balance, XP progress, Continue Playing.
- Play hub: mode cards + category/difficulty filters.

## Step 5 — 10 playable modes (Week 3–5)
Order: Guess the Meme → Guess the Template → Emoji Meme → True or False → Complete the Caption → Guess the Character → Hidden Meme → Guess the Meme Sound → Guess the Video → Speed Round.
- Shared game shell: instructions, timer, hint (coin cost), feedback, result screen, Replay, Share, progress saved.
- Each mode tested on a real phone via Expo Go before moving to the next.

## Step 6 — Leaderboards + polish (Week 5–6)
- World Top 100, Pakistan Top 100, Friends (empty state until friends exist). Refresh via scheduled Edge Function.
- Accessibility, slow-network + offline handling, error/empty states, performance pass.

## Testing checklist (Stage 1 gate — must ALL pass)
- [ ] Every one of the 10 modes: play → correct → wrong → hint → timeout → result → replay → share
- [ ] Auth: Google, Apple, Email; duplicate username rejected; logout/login again
- [ ] Scoring: client cannot inflate score (try submitting twice / editing local state — server must reject)
- [ ] Coins/XP: ledger in `coin_transactions` matches displayed balance after every game
- [ ] Leaderboard shows only real server scores; no fake rows
- [ ] Android EAS build installs and runs; screens fit small + large phones
- [ ] Offline: start a round offline, reconnect, score finalises once, no duplicate coins
- [ ] No secret keys in code; RLS blocks reading another user's private rows

## Deliverables at end of Stage 1
- Working Expo app (APK/AAB via EAS) + Supabase project + admin login skeleton + this docs folder updated with what actually shipped vs. what slipped, with reasons.

## What Stage 1 deliberately does NOT include
Multiplayer, Meme Studio, Creator Hub, Tournaments, AdMob, VIP/IAP, full admin, 8-language localisation — those are Stages 2–4, marked Coming Soon in-app.
