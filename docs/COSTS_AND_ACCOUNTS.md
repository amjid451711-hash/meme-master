# Costs & Accounts Required

Prices checked 2026-11-30 from public pricing pages; they change — re-check at signup. All in USD unless noted. No income is guaranteed.

## One-time
| Item | Cost | Notes |
|---|---|---|
| Google Play Console | $25 once | Needed to publish Android. Pay with international card. |
| Apple Developer Program | $99 / year | Needed to publish iOS. Requires Apple ID + D-U-N-S only for organisation accounts; individual is fine to start. |
| Domain (optional, Stage 4) | ~$10–15 / yr | For landing page + privacy/terms links (stores require them). |

## Monthly at launch (free tiers first)
| Service | Free tier | Paid when… |
|---|---|---|
| Supabase | Free: 500 MB DB, 1 GB storage, 50k MAU | Pro $25/mo when you outgrow it (auth/DB/storage). PITR backups need Pro. |
| Expo / EAS Build | Free tier builds (limited) | EAS Production $29/mo for faster/parallel builds. |
| RevenueCat | Free up to $2,500/mo tracked revenue | 1% above that. No upfront cost. |
| AdMob | Free to use (Google takes its share) | No fee. Needs Play/App Store listing + payments profile. |
| PostHog analytics | Free 1M events/mo | $0.0001/event after. |
| Firebase | Not used as a backend (see Architecture) | Only if you later add FCM directly — Expo Push covers Stage 1–3. |

**Realistic launch running cost: $0–25/mo** until you have real users; ~$54–99/mo (Supabase Pro + EAS) once you grow. Plus Apple $99/yr.

## Accounts YOU must create (Muse cannot create these for you — they need your ID/payment)
1. Google Play Console — play.google.com/console — $25, your Gmail + card.
2. Apple Developer — developer.apple.com — $99/yr, your Apple ID.
3. Supabase — supabase.com — free, your email. (Muse can then set up the project with your approval.)
4. AdMob — admob.google.com — needs a published/ready app + payments profile.
5. RevenueCat — revenuecat.com — free, connect Play + App Store later.
6. Expo / EAS — expo.dev — free, for builds.
7. PostHog (optional) — posthog.com — free tier.

## What you do NOT need to buy
- No Godot licence (free anyway, not used), no Flutter licence, no server/VPS — Supabase hosts the backend.
- No paid meme library: seed content must be original/creator-submitted/licensed, not bought scraped packs.

## Environment gaps found today
- This VM has no Flutter, Godot, Java, or Android SDK — Expo/EAS avoids needing them here.
- iOS: you cannot test an iOS build on this VM; EAS cloud build + TestFlight is the route, and it needs your Apple Developer account.
- Your Windows laptop: install Node 20+ + Expo Go on your phone for Stage 1 testing.
