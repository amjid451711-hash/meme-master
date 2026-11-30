# Roadmap — 4 Stages

Honest note: durations below are build estimates for one developer + Muse, assuming you approve promptly and seed content is ready. They are not launch guarantees. Testing gates each stage — a stage does not start until the previous one passes its checklist.

## STAGE 1 — Core MVP (est. 4–6 weeks)
- Monorepo, Expo app shell, design system, light/dark, splash/onboarding/auth (Google/Apple/Email), username + avatar
- Home dashboard (all 18 sections, real data or honest empty states)
- **10 playable modes:** 1 Guess the Meme, 2 Guess the Template, 3 Emoji Meme, 4 Hidden Meme, 5 Complete the Caption, 6 Guess the Meme Sound, 7 Guess the Video, 8 Guess the Character, 9 True or False, 10 Speed Round
- 12 categories, difficulty filters, EN + Urdu + Roman Urdu first (other languages Stage 4)
- Coins/XP/levels/streak, server-side scoring, basic World + Pakistan + Friends leaderboards
- Supabase migrations for core tables, RLS, seed: 150 licensed/original questions minimum
- **Gate:** all 10 modes playable end-to-end on Android (Expo Go + EAS build), auth + scoring + coins verified, no dead buttons.

## STAGE 2 — Engagement (est. 3–4 weeks)
- Remaining 10 modes: Meme Differences, Meme Puzzle, Meme Battle (vs AI/bot first), Play With Friends (async), Caption Contest, Meme Maker, Rate This Meme, Meme Ranking, Daily Meme Challenge, Meme Survival
- Meme Studio (editor + templates + save/share + submit), Daily Rewards + 7-day streak, Achievements, Friends list, Share score cards (WhatsApp/image), game history + stats

## STAGE 3 — Social & Competition (est. 4–5 weeks)
- Real-time multiplayer: 1v1, 4-player rooms, 8-player tournaments, private rooms + invite codes, random matching, reconnect/timeout handling
- Creator Hub (profiles, collections, Guess the Creator, verified badge, weekly featured), community voting, comments/likes/reporting
- Tournaments (daily/weekly/seasonal/country), country leaderboards, team vs team (basic)

## STAGE 4 — Business & Global Launch (est. 4–6 weeks)
- Admin dashboard (all 15 sections), AdMob (banner/interstitial/rewarded), RevenueCat VIP + store, analytics dashboards, full localisation (8 languages), security audit, privacy/terms, age controls
- Play Store + App Store submission, release checklist (see STAGE1_PLAN.md § Testing), soft launch PK → IN → worldwide

## Total: ~15–21 weeks to launch, if content + accounts are not the bottleneck.
The biggest risk is not code — it is **licensed meme content** (you cannot scrape social media) and **store review** (Apple/Google). Both are planned for, not assumed away.
