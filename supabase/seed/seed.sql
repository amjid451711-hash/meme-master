-- ============================================================================
-- MEME MASTER — Stage 1 Step 2: seed data (supabase/seed/seed.sql)
-- -----------------------------------------------------------------------------
-- NOT yet applied to any live project. Requires a live Supabase project;
-- do NOT run this against any database until the project is created and
-- migration 0001 has been applied.
--
-- What this file does:
--   * Re-inserts the reference seed rows (12 categories, 20 game modes,
--     daily-login / streak / level-up rewards) with ON CONFLICT DO NOTHING,
--     so it is safe to run after migration 0001 and safe to re-run.
--   * It does NOT hand-write 150 question INSERTs (error-prone at this
--     volume). The 150 questions live in seed_questions.json and are loaded
--     by the loader script supabase/seed/load_seed.mjs, which reads the
--     JSON and inserts questions + answers via the service-role key.
--     See the loader's header comment before running it.
-- ============================================================================

-- Categories (same 12 rows as migration 0001 — idempotent).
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

-- Game modes (same 20 rows as migration 0001 — idempotent).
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

-- Rewards (same rows as migration 0001 — idempotent).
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

-- ---------------------------------------------------------------------------
-- Questions: loaded from seed_questions.json via load_seed.mjs (see header
-- above). That loader inserts each question into `questions` and its four
-- options into `answers` (is_correct = true only for correct_index), and
-- resolves the `category` slug to meme_categories.id. Questions are NOT
-- inserted here, by design.
-- ---------------------------------------------------------------------------
