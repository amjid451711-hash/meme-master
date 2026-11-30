-- ============================================================================
-- MEME MASTER — seed verification (run in the Supabase SQL editor AFTER
-- migrations 0001–0003 and load_seed.mjs, on the live meme-master project:
-- ref owzfpenjxdubaliycufn, https://owzfpenjxdubaliycufn.supabase.co).
-- Expected results: 150 questions, 600 answers, 15 per Stage-1 mode,
-- 50 per difficulty (easy/medium/hard), all 12 categories covered,
-- every question with exactly 1 correct answer and 4 options, and all
-- 150 questions both active AND approved (otherwise the app's RLS policy
-- returns none of them).
-- ============================================================================

-- Totals
SELECT 'questions' AS what, count(*) AS n FROM questions
UNION ALL SELECT 'answers', count(*) FROM answers
UNION ALL SELECT 'categories', count(*) FROM meme_categories
UNION ALL SELECT 'game_modes', count(*) FROM game_modes
UNION ALL SELECT 'rewards', count(*) FROM rewards;

-- Per game mode (expect 15 each, 10 modes)
SELECT game_mode, count(*) AS n FROM questions GROUP BY game_mode ORDER BY game_mode;

-- Per difficulty (expect 50 each)
SELECT difficulty, count(*) AS n FROM questions GROUP BY difficulty ORDER BY difficulty;

-- Per category (expect 11–13 each; slugs resolved via meme_categories)
SELECT c.slug, count(q.id) AS n
  FROM meme_categories c LEFT JOIN questions q ON q.category_id = c.id
 GROUP BY c.slug ORDER BY c.slug;

-- Per language (expect en 110, ur 20, roman-ur 20)
SELECT language, count(*) AS n FROM questions GROUP BY language ORDER BY language;

-- RLS gate: questions visible to the app (expect 150)
SELECT count(*) AS visible_questions
  FROM questions WHERE is_active = true AND is_approved = true;

-- Integrity: every question must have exactly 4 answers, exactly 1 correct
SELECT q.id, q.question_text
  FROM questions q
  LEFT JOIN answers a ON a.question_id = q.id
 GROUP BY q.id, q.question_text
HAVING count(a.id) <> 4
    OR count(a.id) FILTER (WHERE a.is_correct) <> 1;

-- RLS enabled on every Stage-1 table (expect 16 rows, all true)
SELECT tablename, rowsecurity
  FROM pg_tables
 WHERE schemaname = 'public'
   AND tablename IN ('users','profiles','meme_categories','memes','questions',
     'answers','game_modes','game_sessions','game_results','answer_submissions',
     'player_progress','achievements','player_achievements','rewards',
     'coin_transactions','leaderboard_entries')
 ORDER BY tablename;
