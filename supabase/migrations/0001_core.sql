-- ============================================================================
-- MEME MASTER — Stage 1 Step 2: Supabase backend core (migration 0001)
-- -----------------------------------------------------------------------------
-- Live project: meme-master, ref owzfpenjxdubaliycufn,
-- https://owzfpenjxdubaliycufn.supabase.co, ap-southeast-1, Free plan.
-- Apply with the Supabase SQL editor (see docs/LIVE_BACKEND_RUNBOOK.md),
-- in order: 0001, 0002, 0003. No live project, no real credentials are
-- involved in this file itself.
--
-- FIXED 2026-11-30 (Step 3): the `questions` table was missing the
-- `is_approved` column that its own RLS policy (and the answers policy)
-- reference — CREATE POLICY would have failed on a live database.
-- The column is now in the table definition below.
-- FIXED 2026-11-30 (live run): idx_game_sessions_user_created referenced
-- game_sessions.created_at, which does not exist (that table has
-- started_at) — index now uses started_at. The live run applied this fix
-- in the SQL Editor; this file now matches what is live.
--
-- Conventions:
--   * Idempotent-ish: CREATE TABLE IF NOT EXISTS / CREATE EXTENSION IF NOT
--     EXISTS / ON CONFLICT DO NOTHING on seed rows, so a re-run does not
--     duplicate seed data. (ALTERs / policy re-creation use DROP IF EXISTS.)
--   * RLS is enabled on EVERY table. Writes that must be server-only
--     (game_sessions, game_results, coin_transactions, answer_submissions)
--     have NO INSERT policy for the `authenticated` role, so only the
--     service_role key (used by Edge Functions) can write them.
--   * `profiles.coins` is a DISPLAY CACHE only. The truth is the append-only
--     `coin_transactions` ledger; the cache is updated by Edge Functions /
--     the submit_answer_tx RPC, never directly by clients.
--   * Scoring is server-authoritative: clients never write their own score.
--     See supabase/functions/submit-answer and migration 0002.
--
-- FIXED 2026-11-30 (parent verification pass): `player_progress` and
-- `leaderboard_entries` originally used composite PRIMARY KEYs including
-- nullable columns (`category_id` / `country_code` / `period_start`).
-- Postgres PRIMARY KEY columns are implicitly NOT NULL, so NULL rows could
-- not be inserted. Both now use a surrogate `id` PK plus a NULL-tolerant
-- UNIQUE index using COALESCE sentinels for the "all" case.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

-- ---------------------------------------------------------------------------
-- Core identity
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS users (
  id            uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  username      citext UNIQUE,
  display_name  text,
  avatar_url    text,
  country_code  text,
  locale        text NOT NULL DEFAULT 'en',
  is_vip        boolean NOT NULL DEFAULT false,
  vip_until     timestamptz,
  is_banned     boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS profiles (
  user_id         uuid PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  bio             text,
  level           int NOT NULL DEFAULT 1,
  xp              int NOT NULL DEFAULT 0,
  -- Display cache only. Truth is coin_transactions (append-only ledger).
  coins           int NOT NULL DEFAULT 0,
  games_played    int NOT NULL DEFAULT 0,
  correct_pct     numeric NOT NULL DEFAULT 0,
  best_score      int NOT NULL DEFAULT 0,
  current_streak  int NOT NULL DEFAULT 0,
  longest_streak  int NOT NULL DEFAULT 0,
  last_login_date date
);

-- ---------------------------------------------------------------------------
-- Content: meme library (licensed / original ONLY)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS meme_categories (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug                text NOT NULL UNIQUE,
  name_en             text NOT NULL,
  name_ur             text,
  icon                text,
  is_country_specific boolean NOT NULL DEFAULT false,
  country_code        text,
  sort_order          int NOT NULL DEFAULT 0,
  is_active           boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS memes (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id   uuid REFERENCES meme_categories (id) ON DELETE SET NULL,
  title         text,
  media_url     text,
  media_type    text CHECK (media_type IN ('image', 'video', 'audio', 'gif')),
  licence_source text,
  licence_url   text,
  creator_id    uuid REFERENCES users (id) ON DELETE SET NULL,
  is_approved   boolean NOT NULL DEFAULT false,
  is_active     boolean NOT NULL DEFAULT true,
  language      text NOT NULL DEFAULT 'en',
  difficulty    text CHECK (difficulty IN ('easy', 'medium', 'hard', 'expert')),
  tags          text[] NOT NULL DEFAULT '{}',
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS questions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meme_id         uuid REFERENCES memes (id) ON DELETE SET NULL,
  game_mode       text NOT NULL,
  category_id     uuid REFERENCES meme_categories (id) ON DELETE SET NULL,
  language        text NOT NULL DEFAULT 'en',
  difficulty      text CHECK (difficulty IN ('easy', 'medium', 'hard', 'expert')),
  question_text   text NOT NULL,
  question_type   text CHECK (question_type IN ('mcq', 'true_false', 'emoji', 'ordering', 'spot_difference')),
  media_url       text,
  time_limit_sec  int NOT NULL DEFAULT 30,
  points          int NOT NULL DEFAULT 100,
  explanation     text,
  is_active       boolean NOT NULL DEFAULT true,
  -- Approval gate: public reads require is_active AND is_approved (see
  -- RLS below). The initial seed batch is loaded approved (see
  -- supabase/seed/load_seed.mjs); future submissions default to false
  -- and need admin approval before players can see them.
  is_approved     boolean NOT NULL DEFAULT false,
  is_new          boolean NOT NULL DEFAULT false,
  is_trending     boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS answers (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
  answer_text text NOT NULL,
  is_correct  boolean NOT NULL DEFAULT false,
  sort_order  int NOT NULL DEFAULT 0
);

-- Exactly one correct answer per question (MCQ). Partial unique index:
-- only rows with is_correct = true participate, so at most one per question.
CREATE UNIQUE INDEX IF NOT EXISTS answers_one_correct
  ON answers (question_id) WHERE is_correct;

CREATE TABLE IF NOT EXISTS game_modes (
  slug        text PRIMARY KEY,
  name        text NOT NULL,
  description text,
  icon        text,
  has_timer   boolean NOT NULL DEFAULT true,
  min_players int NOT NULL DEFAULT 1,
  max_players int NOT NULL DEFAULT 1,
  status      text NOT NULL DEFAULT 'coming_soon'
              CHECK (status IN ('active', 'coming_soon'))
);

-- ---------------------------------------------------------------------------
-- Play
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS game_sessions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  game_mode   text NOT NULL,
  category_id uuid REFERENCES meme_categories (id) ON DELETE SET NULL,
  difficulty  text CHECK (difficulty IN ('easy', 'medium', 'hard', 'expert')),
  status      text NOT NULL DEFAULT 'active'
              CHECK (status IN ('active', 'completed', 'abandoned')),
  started_at  timestamptz NOT NULL DEFAULT now(),
  ended_at    timestamptz,
  room_id     uuid
);

CREATE TABLE IF NOT EXISTS game_results (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id          uuid NOT NULL REFERENCES game_sessions (id) ON DELETE CASCADE,
  user_id             uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  score               int NOT NULL DEFAULT 0,
  correct_count       int NOT NULL DEFAULT 0,
  total_count         int NOT NULL DEFAULT 0,
  xp_earned           int NOT NULL DEFAULT 0,
  coins_earned        int NOT NULL DEFAULT 0,
  best_streak_in_game int NOT NULL DEFAULT 0,
  duration_sec        int,
  created_at          timestamptz NOT NULL DEFAULT now()
);

-- One result row per (session, user); enables upsert from submit_answer_tx.
CREATE UNIQUE INDEX IF NOT EXISTS game_results_session_user
  ON game_results (session_id, user_id);

-- Duplicate-submission guard: a user can answer a given question in a given
-- session at most once. (A unique index on game_results cannot do this —
-- game_results has no question_id — so this dedicated table exists instead.)
CREATE TABLE IF NOT EXISTS answer_submissions (
  session_id  uuid NOT NULL REFERENCES game_sessions (id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  answer_id   uuid REFERENCES answers (id) ON DELETE SET NULL,
  is_correct  boolean NOT NULL DEFAULT false,
  answered_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (session_id, question_id, user_id)
);

CREATE TABLE IF NOT EXISTS player_progress (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  game_mode    text NOT NULL,
  category_id  uuid REFERENCES meme_categories (id) ON DELETE SET NULL,
  best_score   int NOT NULL DEFAULT 0,
  games_played int NOT NULL DEFAULT 0,
  last_played_at timestamptz
);
-- NULL-tolerant uniqueness: NULL category_id means "all categories".
CREATE UNIQUE INDEX IF NOT EXISTS idx_player_progress_unique
  ON player_progress (user_id, game_mode, COALESCE(category_id, '00000000-0000-0000-0000-000000000000'));

CREATE TABLE IF NOT EXISTS achievements (
  slug        text PRIMARY KEY,
  name        text NOT NULL,
  description text,
  icon        text,
  xp_reward   int NOT NULL DEFAULT 0,
  coin_reward int NOT NULL DEFAULT 0,
  condition   jsonb NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS player_achievements (
  user_id        uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  achievement_id text NOT NULL REFERENCES achievements (slug) ON DELETE CASCADE,
  unlocked_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, achievement_id)
);

CREATE TABLE IF NOT EXISTS rewards (
  slug        text PRIMARY KEY,
  type        text NOT NULL
              CHECK (type IN ('daily_login', 'streak', 'level_up', 'tournament', 'referral', 'ad_bonus')),
  coins       int NOT NULL DEFAULT 0,
  xp          int NOT NULL DEFAULT 0,
  day_number  int,
  is_active   boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS coin_transactions (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  amount         int NOT NULL,
  balance_after  int NOT NULL,
  reason         text,
  reference_type text,
  reference_id   uuid,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS leaderboard_entries (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  scope        text NOT NULL CHECK (scope IN ('world', 'friends', 'country', 'weekly', 'monthly')),
  country_code text,
  score        int NOT NULL DEFAULT 0,
  rank         int,
  period_start date
);
-- NULL-tolerant uniqueness: NULL country_code = global scope, NULL period_start = all-time.
CREATE UNIQUE INDEX IF NOT EXISTS idx_leaderboard_entries_unique
  ON leaderboard_entries (user_id, scope, COALESCE(country_code, ''), COALESCE(period_start, DATE '1970-01-01'));

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_questions_mode_cat_diff_lang_active
  ON questions (game_mode, category_id, difficulty, language, is_active);
CREATE INDEX IF NOT EXISTS idx_game_results_user_created
  ON game_results (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_leaderboard_scope_country_period_score
  ON leaderboard_entries (scope, country_code, period_start, score DESC);
CREATE INDEX IF NOT EXISTS idx_coin_transactions_user_created
  ON coin_transactions (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_memes_category_approved_active
  ON memes (category_id, is_approved, is_active);
CREATE INDEX IF NOT EXISTS idx_game_sessions_user_created
  ON game_sessions (user_id, started_at);

-- ---------------------------------------------------------------------------
-- Row Level Security — enabled on ALL tables
-- ---------------------------------------------------------------------------

ALTER TABLE users                ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles             ENABLE ROW LEVEL SECURITY;
ALTER TABLE meme_categories      ENABLE ROW LEVEL SECURITY;
ALTER TABLE memes                ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions            ENABLE ROW LEVEL SECURITY;
ALTER TABLE answers              ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_modes           ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_sessions        ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_results         ENABLE ROW LEVEL SECURITY;
ALTER TABLE answer_submissions   ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_progress      ENABLE ROW LEVEL SECURITY;
ALTER TABLE achievements         ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_achievements  ENABLE ROW LEVEL SECURITY;
ALTER TABLE rewards              ENABLE ROW LEVEL SECURITY;
ALTER TABLE coin_transactions    ENABLE ROW LEVEL SECURITY;
ALTER TABLE leaderboard_entries  ENABLE ROW LEVEL SECURITY;

-- users: public read of non-banned users (plus own row even if banned);
-- users may update only their own row.
DROP POLICY IF EXISTS users_select_public ON users;
CREATE POLICY users_select_public ON users FOR SELECT TO anon, authenticated
  USING (is_banned = false OR id = auth.uid());
DROP POLICY IF EXISTS users_update_own ON users;
CREATE POLICY users_update_own ON users FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- profiles: anyone may read a non-banned user's basic profile; a user may
-- read/update only their own full row.
DROP POLICY IF EXISTS profiles_select ON profiles;
CREATE POLICY profiles_select ON profiles FOR SELECT TO anon, authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM users u WHERE u.id = profiles.user_id AND u.is_banned = false)
  );
DROP POLICY IF EXISTS profiles_update_own ON profiles;
CREATE POLICY profiles_update_own ON profiles FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- memes / questions / answers: public read ONLY when active AND approved.
DROP POLICY IF EXISTS memes_select_approved ON memes;
CREATE POLICY memes_select_approved ON memes FOR SELECT TO anon, authenticated
  USING (is_active = true AND is_approved = true);
DROP POLICY IF EXISTS questions_select_approved ON questions;
CREATE POLICY questions_select_approved ON questions FOR SELECT TO anon, authenticated
  USING (is_active = true AND is_approved = true);
DROP POLICY IF EXISTS answers_select_approved ON answers;
CREATE POLICY answers_select_approved ON answers FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM questions q
      WHERE q.id = answers.question_id
        AND q.is_active = true AND q.is_approved = true
    )
  );

-- Reference data: readable by everyone.
DROP POLICY IF EXISTS meme_categories_select_all ON meme_categories;
CREATE POLICY meme_categories_select_all ON meme_categories FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS game_modes_select_all ON game_modes;
CREATE POLICY game_modes_select_all ON game_modes FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS achievements_select_all ON achievements;
CREATE POLICY achievements_select_all ON achievements FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS rewards_select_all ON rewards;
CREATE POLICY rewards_select_all ON rewards FOR SELECT TO anon, authenticated USING (true);

-- game_sessions / game_results / coin_transactions / answer_submissions:
-- SELECT own rows only. NO INSERT / UPDATE / DELETE policy for `authenticated`,
-- so with RLS enabled those writes are denied for app users; only the
-- service_role key (Edge Functions) bypasses RLS and may write.
DROP POLICY IF EXISTS game_sessions_select_own ON game_sessions;
CREATE POLICY game_sessions_select_own ON game_sessions FOR SELECT TO authenticated
  USING (user_id = auth.uid());
DROP POLICY IF EXISTS game_results_select_own ON game_results;
CREATE POLICY game_results_select_own ON game_results FOR SELECT TO authenticated
  USING (user_id = auth.uid());
DROP POLICY IF EXISTS coin_transactions_select_own ON coin_transactions;
CREATE POLICY coin_transactions_select_own ON coin_transactions FOR SELECT TO authenticated
  USING (user_id = auth.uid());
DROP POLICY IF EXISTS answer_submissions_select_own ON answer_submissions;
CREATE POLICY answer_submissions_select_own ON answer_submissions FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- leaderboard_entries: readable by everyone (ranks are public).
DROP POLICY IF EXISTS leaderboard_entries_select_all ON leaderboard_entries;
CREATE POLICY leaderboard_entries_select_all ON leaderboard_entries FOR SELECT TO anon, authenticated USING (true);

-- player_progress / player_achievements: own rows only; user may
-- insert/update their own rows (server also writes via service role).
DROP POLICY IF EXISTS player_progress_select_own ON player_progress;
CREATE POLICY player_progress_select_own ON player_progress FOR SELECT TO authenticated
  USING (user_id = auth.uid());
DROP POLICY IF EXISTS player_progress_insert_own ON player_progress;
CREATE POLICY player_progress_insert_own ON player_progress FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS player_progress_update_own ON player_progress;
CREATE POLICY player_progress_update_own ON player_progress FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS player_achievements_select_own ON player_achievements;
CREATE POLICY player_achievements_select_own ON player_achievements FOR SELECT TO authenticated
  USING (user_id = auth.uid());
DROP POLICY IF EXISTS player_achievements_insert_own ON player_achievements;
CREATE POLICY player_achievements_insert_own ON player_achievements FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS player_achievements_update_own ON player_achievements;
CREATE POLICY player_achievements_update_own ON player_achievements FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Seed: 12 meme categories
-- ---------------------------------------------------------------------------

INSERT INTO meme_categories (slug, name_en, name_ur, icon, is_country_specific, country_code, sort_order) VALUES
  ('pakistani',     'Pakistani Memes',        'پاکستانی میمز',        '🇵🇰', true,  'PK',  1),
  ('indian',        'Indian Memes',           'بھارتی میمز',           '🇮🇳', true,  'IN',  2),
  ('international', 'International Memes',    'بین الاقوامی میمز',     '🌍', false, NULL, 3),
  ('classic',       'Classic Memes',          'کلاسک میمز',            '🖼️', false, NULL, 4),
  ('trending',      'Trending Memes',         'ٹرینڈنگ میمز',          '🔥', false, NULL, 5),
  ('animal',        'Animal Memes',           'جانوروں کے میمز',        '🐶', false, NULL, 6),
  ('gaming',        'Gaming Memes',           'گیمنگ میمز',            '🎮', false, NULL, 7),
  ('sports',        'Sports Memes',           'کھیلوں کے میمز',         '⚽', false, NULL, 8),
  ('school-college','School & College Memes', 'اسکول اور کالج میمز',   '🎒', false, NULL, 9),
  ('office-life',   'Office Life Memes',      'آفس لائف میمز',          '💼', false, NULL, 10),
  ('food',          'Food Memes',             'کھانے کے میمز',          '🍔', false, NULL, 11),
  ('ai',            'AI Memes',               'اے آئی میمز',            '🤖', false, NULL, 12)
ON CONFLICT (slug) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Seed: 20 game modes — 10 active (Stage 1), 10 coming soon
-- ---------------------------------------------------------------------------

INSERT INTO game_modes (slug, name, description, icon, has_timer, min_players, max_players, status) VALUES
  ('guess-the-meme',        'Guess the Meme',         'Name the meme from its description.',                     '🕵️', true,  1, 1, 'active'),
  ('guess-the-template',    'Guess the Template',     'Pick the meme template that fits the caption.',           '🧩', true,  1, 1, 'active'),
  ('emoji-meme',            'Emoji Meme',             'Decode the emoji sequence into the meme it means.',       '😀', true,  1, 1, 'active'),
  ('hidden-meme',           'Hidden Meme',            'Identify the meme from one small cropped detail.',        '🔍', true,  1, 1, 'active'),
  ('complete-the-caption',  'Complete the Caption',   'Choose the funniest correct ending for the caption.',     '✍️', true,  1, 1, 'active'),
  ('guess-the-meme-sound',  'Guess the Meme Sound',   'Hear (or read) a sound clue and name the meme.',          '🔊', true,  1, 1, 'active'),
  ('guess-the-video',       'Guess the Video',        'Name the viral video from its description.',              '🎬', true,  1, 1, 'active'),
  ('guess-the-character',   'Guess the Character',    'Identify the meme character from the description.',       '🎭', true,  1, 1, 'active'),
  ('true-or-false',         'True or False',          'Decide whether the statement about a meme is true.',      '✅', true,  1, 1, 'active'),
  ('speed-round',           'Speed Round',            'Fast-fire meme questions against a 10-second clock.',      '⚡', true,  1, 1, 'active'),
  ('meme-differences',      'Meme Differences',       'Spot the differences between two nearly identical memes.','👀', true,  1, 1, 'coming_soon'),
  ('meme-puzzle',           'Meme Puzzle',            'Solve a jigsaw puzzle made from a meme image.',           '🧩', false, 1, 1, 'coming_soon'),
  ('meme-battle',           'Meme Battle',            'Head-to-head meme quiz against another player.',          '⚔️', true,  2, 2, 'coming_soon'),
  ('play-with-friends',     'Play with Friends',      'Create a room and quiz your friends together.',           '👥', true,  2, 8, 'coming_soon'),
  ('meme-caption-contest',  'Meme Caption Contest',   'Write the best caption and let players vote.',            '🏆', false, 1, 8, 'coming_soon'),
  ('meme-maker',            'Meme Maker',             'Make your own meme and share it with the community.',     '🎨', false, 1, 1, 'coming_soon'),
  ('rate-this-meme',        'Rate This Meme',         'Rate memes and see how your taste compares.',             '⭐', false, 1, 1, 'coming_soon'),
  ('meme-ranking',          'Meme Ranking',           'Rank memes and climb the community ranking.',             '📊', false, 1, 1, 'coming_soon'),
  ('daily-meme-challenge',  'Daily Meme Challenge',   'One fresh challenge every day — streaks earn rewards.',   '📅', true,  1, 1, 'coming_soon'),
  ('meme-survival',         'Meme Survival',          'Keep answering until one wrong answer ends the run.',     '💀', true,  1, 1, 'coming_soon')
ON CONFLICT (slug) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Seed: rewards — daily login days 1–7 + streak + level-up
-- ---------------------------------------------------------------------------

INSERT INTO rewards (slug, type, coins, xp, day_number) VALUES
  ('daily-login-day-1', 'daily_login',  50,  10, 1),
  ('daily-login-day-2', 'daily_login', 100,  20, 2),
  ('daily-login-day-3', 'daily_login', 150,  30, 3),
  ('daily-login-day-4', 'daily_login', 200,  40, 4),
  ('daily-login-day-5', 'daily_login', 250,  50, 5),
  ('daily-login-day-6', 'daily_login', 300,  60, 6),
  ('daily-login-day-7', 'daily_login', 500, 100, 7),
  ('streak-3-day',      'streak',      300,  50, NULL),
  ('streak-7-day',      'streak',     1000, 200, NULL),
  ('level-up',          'level_up',    200,   0, NULL)
ON CONFLICT (slug) DO NOTHING;
