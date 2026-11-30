# MEME MASTER — Guess It. Laugh. Challenge Everyone.

Global free-to-play meme guessing game from Pakistan. Android + iOS first, web later.

**Status: Stage 1, Steps 1–3 built (2026-11-30).** Expo app shell + auth/profile
screens are written and typecheck; migrations 0001–0003, seed data (150
questions) and Edge Functions are written but **NOT yet applied to the
live project** — that needs the browser runbook in
`docs/LIVE_BACKEND_RUNBOOK.md` (anon key, SQL Editor, seed loader, function
deploy). Live project: meme-master, ref `owzfpenjxdubaliycufn`,
https://owzfpenjxdubaliycufn.supabase.co, ap-southeast-1, Free plan.
Nothing is published; no real-device testing done yet.

## What was inspected (2026-11-30)
- This VM: Linux, Node v24.22.1, npm 10.9.4, Python 3.12.3, Git 2.43.0, 147 GB free.
- **NOT installed:** Flutter/Dart, Godot, Java/JDK, Android SDK, Xcode. Installing Flutter + Android SDK is possible on this VM, but iOS builds still need a Mac or EAS cloud build.
- Existing projects checked — **no Meme Master code exists yet.** Nothing was deleted or replaced.
  - `study-pakistan/` — Next.js + Supabase monorepo (pattern reused here).
  - `medlab-global/` — Expo/React Native work (pattern reused here).
  - `Medical_Laboratory_Content/` — lab videos, untouched.

## Final stack (one coherent stack — see docs/ARCHITECTURE.md for reasons)
| Layer | Choice |
|---|---|
| App | **Expo React Native + TypeScript** — one codebase, Android + iOS + web |
| Backend | **Supabase** — Postgres, Auth, Storage, Realtime, Edge Functions (Deno) |
| Admin | **Next.js** in same monorepo, same Supabase project |
| Payments | **RevenueCat** (VIP + coin packs) + Google Play / App Store billing |
| Ads | **Google AdMob** (`react-native-google-mobile-ads`) |
| Push | **Expo Push / EAS** (no second backend) |
| Analytics | Supabase events + PostHog (free tier) — no fake analytics |
| Game animation | Reanimated + Skia/Lottie — **Godot NOT used** (see Architecture doc) |

## Folder structure
```
apps/mobile/     Expo app — screens, 20 game modes, store, services
apps/admin/      Next.js admin dashboard (15 sections)
apps/web/        Future marketing / web-play landing (empty for now)
packages/shared/ Types, scoring/XP/coin logic, i18n (EN/UR/Roman Urdu/HI/AR/ES/FR/PT)
supabase/        migrations, Edge Functions, seed data
docs/            ARCHITECTURE, DATABASE_SCHEMA, UI_SCREENS, ROADMAP,
                 COSTS_AND_ACCOUNTS, MONETIZATION, STAGE1_PLAN
assets/brand/    Logo, colours, fonts (to be created in Stage 1)
```

## Docs — read in this order
1. `docs/ARCHITECTURE.md` — decisions + why Godot/Flutter were not chosen
2. `docs/DATABASE_SCHEMA.md` — all 30 tables, RLS, server-side scoring
3. `docs/UI_SCREENS.md` — full screen list (Home, 20 modes, Store, VIP, Admin…)
4. `docs/ROADMAP.md` — Stages 1–4
5. `docs/COSTS_AND_ACCOUNTS.md` — real costs + accounts you must create
6. `docs/MONETIZATION.md` — AdMob, IAP, VIP, sponsors (no income guaranteed)
7. `docs/STAGE1_PLAN.md` — what happens first after your approval
8. `docs/LIVE_BACKEND_RUNBOOK.md` — exact steps to wire the live Supabase
   project (anon key, migrations, seed, Edge Function deploy, live test)

## Rules for this project
- No placeholder data presented as real analytics. No fake backend.
- No secret keys in frontend code. Ever.
- No meme image/audio/video reused from social media without licence / creator permission. Seed content must be original or licensed.
- No gambling mechanics, no paid loot boxes. Coins are virtual, non-withdrawable.
- No code stage starts until you approve the Stage 1 plan.
