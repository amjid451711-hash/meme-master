# Database Architecture — Supabase Postgres

All 30 tables from your brief, grouped. Full SQL migrations are written in Stage 1 — this is the approved design to build from.

**Live project:** meme-master, ref `owzfpenjxdubaliycufn`,
https://owzfpenjxdubaliycufn.supabase.co, ap-southeast-1, Free plan
(account lk3279467@gmail.com). Migration 0001 creates the **16 Stage-1
tables** listed below under Core identity / Content / Play (users,
profiles, meme_categories, memes, questions, answers, game_modes,
game_sessions, game_results, answer_submissions, player_progress,
achievements, player_achievements, rewards, coin_transactions,
leaderboard_entries). The remaining tables (admin_users, audit_logs,
friends, multiplayer_rooms, room_players, tournaments, comments, likes,
reports, creator_profiles, creator_submissions, subscriptions,
purchases, notifications) are the full design for Stages 2–4 and do
not exist in the live database yet.

**Step 3 corrections (2026-11-30):**
- `player_progress` and `leaderboard_entries` do NOT use composite
  primary keys: both use a surrogate `id` PK plus a NULL-tolerant UNIQUE
  index with COALESCE sentinels (Postgres PK columns are implicitly NOT
  NULL, so the old composite PKs could not store NULL category /
  country / period). The migration matches this doc now.
- `questions` has an `is_approved` column (added in Step 3 — the Step 2
  migration was missing it even though its RLS policy referenced it).
- `grant_daily_reward_tx` RPC (migration 0003) makes daily-reward
  grants atomic; `handle_new_user()` trigger creates public `users` +
  `profiles` rows on sign-up.

## Core identity
- `users` (Supabase Auth `auth.users` is the source; this is the public profile mirror) — `id uuid PK → auth.users`, `username citext UNIQUE`, `display_name`, `avatar_url`, `country_code`, `locale`, `is_vip`, `vip_until`, `is_banned`, `created_at`
- `profiles` — `user_id FK`, `bio`, `level`, `xp`, `coins` (display cache only — truth is `coin_transactions`), `games_played`, `correct_pct`, `best_score`, `current_streak`, `longest_streak`, `last_login_date`
- `admin_users` — `user_id FK`, `role: super_admin | moderator | content_editor | support`, `permissions jsonb`, `created_by`
- `audit_logs` — `actor_id`, `action`, `entity`, `entity_id`, `metadata jsonb`, `created_at` (append-only; no UPDATE/DELETE by RLS)

## Content (the meme library — licensed/original ONLY)
- `meme_categories` — `slug UNIQUE`, `name_en`, `name_ur`, `icon`, `is_country_specific`, `country_code NULL`, `sort_order`, `is_active`
  - Seed: pakistani, indian, international, classic, trending, animal, gaming, sports, school-college, office-life, food, ai
- `memes` — `id`, `category_id FK`, `title`, `media_url` (Storage), `media_type: image|video|audio|gif`, `licence_source`, `licence_url`, `creator_id NULL`, `is_approved`, `is_active`, `language`, `difficulty`, `tags text[]`
- `questions` — `meme_id FK NULL`, `game_mode`, `category_id FK`, `language`, `difficulty: easy|medium|hard|expert`, `question_text`, `question_type: mcq|true_false|emoji|ordering|spot_difference`, `media_url NULL`, `time_limit_sec`, `points`, `explanation`, `is_active`, `is_approved` (public reads require both), `is_new`, `is_trending`
- `answers` — `question_id FK`, `answer_text`, `is_correct`, `sort_order` (exactly 1 correct per MCQ; enforced by partial unique index)
- `game_modes` — `slug UNIQUE` (20 rows), `name`, `description`, `icon`, `has_timer`, `min_players`, `max_players`, `is_active`

## Play
- `game_sessions` — `id`, `user_id FK`, `game_mode`, `category_id NULL`, `difficulty`, `status: active|completed|abandoned`, `started_at`, `ended_at`, `room_id NULL`
- `game_results` — `session_id FK`, `user_id FK`, `score` (server-written only), `correct_count`, `total_count`, `xp_earned`, `coins_earned`, `best_streak_in_game`, `duration_sec`, `created_at`
- `player_progress` — surrogate `id` PK; `user_id FK, game_mode, category_id` NULL-tolerant UNIQUE (COALESCE sentinel for "all categories"), `best_score`, `games_played`, `last_played_at`
- `achievements` — `slug UNIQUE`, `name`, `description`, `icon`, `xp_reward`, `coin_reward`, `condition jsonb`
- `player_achievements` — (implied by your brief; add in migration) `user_id FK, achievement_id FK` UNIQUE, `unlocked_at`
- `rewards` — `slug UNIQUE`, `type: daily_login|streak|level_up|tournament|referral|ad_bonus`, `coins`, `xp`, `day_number NULL`, `is_active`
- `coin_transactions` — `id`, `user_id FK`, `amount` (+/-), `balance_after`, `reason`, `reference_type`, `reference_id`, `created_at` — **append-only ledger; `profiles.coins` is a cached sum, never edited directly**

## Social / multiplayer
- `friends` — `requester_id FK, addressee_id FK` UNIQUE pair, `status: pending|accepted|blocked`, `created_at`
- `multiplayer_rooms` — `id`, `code TEXT UNIQUE` (invite code), `host_id FK`, `game_mode`, `max_players`, `status: waiting|playing|finished`, `is_private`, `current_question_id NULL`, `round_ends_at NULL`
- `room_players` — `room_id FK, user_id FK` UNIQUE, `score`, `is_connected`, `last_seen_at`
- `tournaments` — `id`, `name`, `type: daily|weekly|seasonal|country`, `starts_at`, `ends_at`, `entry_fee_coins`, `prize_coins`, `status`
- `leaderboard_entries` — surrogate `id` PK; `user_id FK`, `scope: world|friends|country|weekly|monthly`, `country_code NULL`, `score`, `rank` (materialised, refreshed by scheduled function, not live-computed per request), `period_start`; NULL-tolerant UNIQUE on `(user_id, scope, COALESCE(country_code, ''), COALESCE(period_start, '1970-01-01'))`
- `comments` — `meme_id FK / submission_id FK`, `user_id FK`, `body`, `is_hidden`, `created_at`
- `likes` — `user_id FK, meme_id FK / submission_id FK` UNIQUE, `created_at`
- `reports` — `reporter_id FK`, `target_type: meme|comment|user|submission`, `target_id`, `reason`, `status: open|reviewed|actioned|dismissed`, `moderator_id NULL`

## Creators & commerce
- `creator_profiles` — `user_id FK UNIQUE`, `display_name`, `bio`, `is_verified`, `follower_count` (cached), `total_likes`, `is_sponsored_eligible`
- `creator_submissions` — `creator_id FK`, `meme_id FK NULL`, `title`, `media_url`, `status: pending|approved|rejected`, `reviewed_by NULL`, `review_note NULL`
- `subscriptions` — `user_id FK`, `provider: revenuecat`, `product_id`, `status: active|expired|cancelled`, `current_period_end`, `original_transaction_id`
- `purchases` — `user_id FK`, `product_id`, `provider_transaction_id UNIQUE`, `amount_cents`, `currency`, `coins_granted`, `status`, `receipt jsonb`
- `notifications` — `user_id FK`, `type`, `title`, `body`, `data jsonb`, `is_read`, `created_at`

## Server-side functions & triggers (migrations 0002–0003)
- `submit_answer_tx(session, question, answer, user)` — atomic answer
  submission: session/time/duplicate checks on the server clock,
  server-side scoring, `answer_submissions` + `game_results` + coin
  ledger writes in one transaction. Service-role only.
- `grant_daily_reward_tx(user)` — atomic daily reward: locks the profile
  row first, so concurrent first claims serialise and the second returns
  `already_claimed: true` instead of minting twice. Service-role only;
  called by the `grant-daily-reward` Edge Function.
- `handle_new_user()` trigger on `auth.users` — creates the public
  `users` + `profiles` rows on sign-up, so the app never inserts them
  (no INSERT policy for app clients) and sign-up cannot leave a player
  without a profile.
- `delete-account` Edge Function — service-role delete of the auth user;
  public rows cascade. The app's delete-account button calls it; there
  is no client-side delete.

## Key relationships / indexes / RLS (summary)
- FKs everywhere above; `ON DELETE CASCADE` for user-owned rows, `SET NULL` for creator references.
- Indexes: `questions(game_mode, category_id, difficulty, language, is_active)`, `game_results(user_id, created_at)`, `leaderboard_entries(scope, country_code, period_start, score DESC)`, `coin_transactions(user_id, created_at)`, `memes(category_id, is_approved, is_active)`, `multiplayer_rooms(code)`.
- RLS: users read own row + public profiles; `memes/questions` readable only when `is_active AND is_approved`; `coin_transactions` / `game_results` insertable only by Edge Function service role, readable by owner; `admin_users` tables readable only by `role IN (super_admin, moderator…)` via JWT claim check in policy; `audit_logs` insert-only.
- No table is world-writable. Every write path is either RLS-checked or goes through an Edge Function.
