# UI/UX & Screen List — MEME MASTER

## Design system (to be built in Stage 1, `apps/mobile/src/theme/`)
- Palette: Deep navy `#0F1226` (dark) / white (light), electric purple `#7C4DFF`, hot pink `#FF2E88`, lime `#B6FF3C`, amber `#FFC531`. Meme-energy, but text contrast WCAG AA minimum.
- Typography: one display font (e.g. Bricolage / Fredoka — licence-checked) for headings, Inter/system for body. Urdu/Arabic: Noto Nastaliq / Noto Naskh Arabic fallback.
- Components: `MemeCard`, `GameButton`, `TimerRing`, `ScorePop`, `CoinPill`, `XPB ar`, `Avatar`, `LeaderboardRow`, `BottomNav`, `EmptyState`, `ErrorState`, `ConfirmDialog`, `LoadingSkeleton`. Every reusable piece lives once in `components/`.
- Themes: light + dark, system-following, toggle in Settings. Animations: Reanimated (screen transitions, timer, streak flame), Lottie for win/confetti.
- Bottom nav (6): Home | Play | Compete | Meme Studio | Community | Profile

## Screens — app (Expo)
1. Splash → 2. Onboarding (3 slides) → 3. Login / Register (Google, Apple, Email) → 4. Username + Avatar setup
5. **Home** — Daily Meme Challenge card, Trending Memes rail, New Meme Quiz, Continue Playing, Daily Rewards, Featured Creators, Weekly Champions, Recommended Games, search, notifications bell, profile chip, coin balance, XP bar
6. **Play hub** — all 20 modes as cards, with category + difficulty filters (Easy/Medium/Hard/Expert, New/Trending/Popular)
7. **Game screens (20, one each, same shell, different logic):**
   1 Guess the Meme · 2 Guess the Template · 3 Emoji Meme · 4 Hidden Meme · 5 Complete the Caption · 6 Guess the Meme Sound · 7 Guess the Video · 8 Guess the Character · 9 Meme Differences · 10 Meme Puzzle · 11 True or False · 12 Speed Round · 13 Meme Battle · 14 Play With Friends · 15 Meme Caption Contest · 16 Meme Maker · 17 Rate This Meme · 18 Meme Ranking · 19 Daily Meme Challenge · 20 Meme Survival
   - Every mode screen has: instructions sheet, timer (where applicable), hint button (costs coins), correct/incorrect feedback, scoring, result screen, Replay, Share result, progress saved.
   - Stage 1 ships 10 modes (see STAGE1_PLAN.md); the other 10 are marked **Coming Soon** with a real date, not a dead button.
8. Category browser (12 categories) + language picker (EN, UR, Roman Urdu, HI, AR, ES, FR, PT)
9. Results screen (shared) — score, XP, coins, best streak, share card image
10. Leaderboards — World Top 100, Pakistan Top 100, India Top 100, Friends, Weekly/Monthly Champions, Fastest, Streak, Creators
11. Tournaments — list, detail, history, join (Stage 3)
12. Friends — list, search, invite code, challenge link, WhatsApp share
13. **Meme Studio** — editor (upload, top/bottom text, fonts, colours, stickers, emoji, templates), save/share, submit to community, my submissions, voting
14. **Community / Creator Hub** — creator profiles, collections, Guess the Creator, Featured Creator of the Week, verified badge, creator leaderboard
15. **Store** — coin packs, hints, avatars, themes, level packs (prices from RevenueCat, never hard-coded)
16. **VIP** — benefits, price, subscribe / manage, restore purchases
17. **Profile** — level (Beginner 1 → Explorer 5 → Expert 10 → Master 20 → Legend 50 → God 100), stats, badges, favourites, game history, streak, settings, privacy
18. Settings — theme, language, notifications, sound, privacy, terms, logout, delete account
19. Daily Rewards modal + streak calendar

## Screens — admin (Next.js, 15 sections)
Overview · User Management · Meme Library · Question Management · Category Management · Video Management · Creator Management · Tournament Management · Rewards Management · Advertisement Management · VIP Management · Reports & Moderation · Analytics · Notifications · Application Settings. Role-based: super_admin sees all; moderator sees moderation + content; content_editor sees library/questions only.

## Screens NOT to fake
- Any button that cannot work yet says **Coming Soon — Stage X** and is disabled with that label. No dead buttons.
- Leaderboards/analytics show only real server data; empty states say "No players yet" — never invented numbers.
