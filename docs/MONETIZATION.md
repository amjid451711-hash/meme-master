# Monetization — MEME MASTER

**No income guaranteed.** Figures below are mechanics, not forecasts. Revenue depends on real users, retention and ad fill — none of which exist yet.

## 1. Google AdMob (free-to-play base)
- **Banner:** Home + results screens only, never inside active gameplay or over answer buttons.
- **Interstitial:** only between rounds (e.g. after every 3rd completed game), never mid-question, with a 60-second minimum gap. Frequency caps in AdMob + in-app.
- **Rewarded:** optional, user-initiated only — watch an ad for 1 hint, 1 extra life, or +50 coins (daily cap: 5/day). Never required to progress.
- Test ad units in dev; real ad unit IDs only in EAS Secrets, per platform. AdMob account + payments profile required before real ads earn anything.

## 2. In-app store (RevenueCat + Play Billing / StoreKit)
- Coin packs (e.g. 500 / 1,200 / 3,000 coins), premium hints, avatars, themes, level packs.
- Prices set in RevenueCat / store consoles, read live by the app — never hard-coded in code.
- Purchases verified server-side (RevenueCat webhook → `purchases` + `coin_transactions`). Client never grants coins for a purchase.

## 3. MEME MASTER VIP (subscription)
- Ad-free, exclusive meme packs, VIP avatars, special profile themes, extra daily challenges, premium features.
- Monthly + yearly plans via RevenueCat; restore-purchases + manage-subscription links in-app; cancellations handled by the store, not by us.
- VIP status is read from `subscriptions` (server), not from a local flag.

## 4. Sponsored challenges & creator partnerships (Stage 4)
- A brand pays for a themed challenge/pack; it is labelled **Sponsored** in-app, content approved by admin, and never mixed into ranked scoring.
- Creator promotion: verified creators can run sponsored collections; revenue share agreed per creator in writing, tracked in admin.

## 5. Rules that protect the game (and the store listing)
- Coins are virtual entertainment currency, **not withdrawable cash**. No cash-out, no gambling-style mechanics, no paid random reward boxes — as you specified.
- No pay-to-win in ranked play: hints/lives bought with coins are disabled in tournaments/leaderboard-ranked modes, or ranked modes use a separate no-boost ruleset (decided in Stage 3).
- Kids/age: age gate at signup, age-appropriate content filter, no personalised ads for under-18s where the law requires it (Pakistan/UK/EU/US rules differ — legal review in Stage 4).
- Analytics: ad impressions, rewarded completion rate, IAP conversion, VIP churn — real events only, in PostHog/Supabase. No invented numbers in any dashboard.

## Marketing (summary — full plan in Stage 4)
- Pakistan launch first: TikTok challenges, YouTube Shorts, Instagram Reels, WhatsApp score-card sharing, referral coins.
- Then India / Middle East / UK / USA with localised packs + country tournaments. Creator collaborations, not paid installs as the main channel.
