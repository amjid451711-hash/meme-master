-- MEME MASTER 0007 — dedupe: remove similar modes/questions/categories (2026-12-01).
-- User decision: no two games/questions/categories may repeat the same meme.
-- 1) Delete the 5 similar modes' questions (75) + the 40 questions whose format
--    now lives in a different kept mode. 2) One category per format/scene.
-- 3) Delete the 5 mode rows. Kept: 35 questions (5 per format-mode + 15 caption).
-- Answers cascade (answers.question_id ON DELETE CASCADE); game_results rows
-- referencing deleted questions cascade too. No real players yet, so no balances move.

-- 1a) All questions of the 5 removed modes.
DELETE FROM questions WHERE game_mode IN ('guess-the-template','guess-the-character','speed-round','guess-the-meme-sound','guess-the-video');

-- 1b) Kept MCQ modes: drop questions whose format now lives in another mode.
DELETE FROM questions q WHERE q.game_mode = 'guess-the-meme' AND NOT EXISTS (SELECT 1 FROM answers a WHERE a.question_id = q.id AND a.is_correct AND a.answer_text IN ('Doge','Gigachad','Hide the Pain Harold','Is This a Pigeon?','Panik Kalm Panik'));
DELETE FROM questions q WHERE q.game_mode = 'emoji-meme' AND NOT EXISTS (SELECT 1 FROM answers a WHERE a.question_id = q.id AND a.is_correct AND a.answer_text IN ('Distracted Boyfriend','Expanding Brain','One Does Not Simply','Success Kid','Two Buttons'));
DELETE FROM questions q WHERE q.game_mode = 'hidden-meme' AND NOT EXISTS (SELECT 1 FROM answers a WHERE a.question_id = q.id AND a.is_correct AND a.answer_text IN ('Bernie Mittens','Pepe the Frog','Always Has Been','Change My Mind','Drake Hotline Bling'));

-- 1c) True-or-false: keep only the 5 statements whose format lives here.
DELETE FROM questions q WHERE q.game_mode = 'true-or-false' AND NOT (q.question_text LIKE '%Left Exit 12%' OR q.question_text LIKE '%Surprised Pikachu%' OR q.question_text LIKE '%This Is Fine%' OR q.question_text LIKE '%Spider-Man Pointing%' OR q.question_text LIKE '%Woman Yelling at a Cat%');

-- 2) One category per format/scene (explicit kept-question ids).
UPDATE questions SET category_id = (SELECT id FROM meme_categories WHERE slug='animal') WHERE id IN ('0280c105-4fb5-56c1-922e-51579e249541', '1a19fd95-6524-5e0e-92b1-688ff6d046c6', '517b2707-fcd3-5f29-88cd-f0875352500f');
UPDATE questions SET category_id = (SELECT id FROM meme_categories WHERE slug='classic') WHERE id IN ('0d4c5f26-bd60-5697-be17-332c36775157', '54bd362d-5bcb-5c13-998e-be29f15a7899', '5d87c569-0202-5208-809c-f30f703b5104', '60e19179-689c-58ce-ad5f-399ec2396729', '70c418d8-5efb-5042-b8fc-24d915721429', '914a5e09-d812-5b23-9637-fc08ff9acf32', '95688cf9-95cb-5c51-b507-efe456cecf5a', '98dc9103-a224-5c52-abbf-3c26d88d9652', 'bb025223-e7ef-54b7-9d98-d0bb162c61b6', 'de426a05-00ff-5b84-b213-f086d5ae28e1', 'e2b27925-f0ba-5e5c-8368-378f93cd7c63', 'f8219a6d-fb05-5ded-90b6-37474e0bb28d', 'fa853392-ff8d-5c01-a473-4dd44c7dd66a');
UPDATE questions SET category_id = (SELECT id FROM meme_categories WHERE slug='food') WHERE id IN ('4d7f1299-c346-50a9-9fdb-1244894e8948');
UPDATE questions SET category_id = (SELECT id FROM meme_categories WHERE slug='gaming') WHERE id IN ('25fde909-48ab-5b8e-b58a-452d8acbfba9');
UPDATE questions SET category_id = (SELECT id FROM meme_categories WHERE slug='international') WHERE id IN ('7d6147fc-cd59-51c7-afb0-5523b708d381');
UPDATE questions SET category_id = (SELECT id FROM meme_categories WHERE slug='office-life') WHERE id IN ('f932b298-e5cb-5e0f-947d-2f91e2840494');
UPDATE questions SET category_id = (SELECT id FROM meme_categories WHERE slug='pakistani') WHERE id IN ('3a6a34c0-9eaf-5a05-ab21-eb9a70e7df32', '88ad7731-99ee-56f9-9446-1046714fd17b');
UPDATE questions SET category_id = (SELECT id FROM meme_categories WHERE slug='school-college') WHERE id IN ('108b9fec-732e-522b-9a74-7e4b446dd7f5', '332e1568-3aea-5c41-be9c-541d73ab56af', '58b77e54-e18c-55a7-8e12-c6895b897bd8', '7ef7869b-3311-5ce4-bb86-544e064a2e42', '98575fca-6081-5db1-8609-c4432e9090b2', 'ac8bd27a-3c55-564d-b7fd-e834583961d7', 'c32fd1ae-3c7e-53b5-8059-5995bc5288d1');
UPDATE questions SET category_id = (SELECT id FROM meme_categories WHERE slug='trending') WHERE id IN ('110bc34a-d50c-58bc-ae2e-16a9197adf21', '3d0ddf24-871d-5aac-aa47-fea6fc1beb3f', 'b26f2db6-6f02-5ac6-84db-1e66c24b520c', 'c0e99e87-3a50-5bcf-b1cd-33fb9dfe035d', 'da7c5346-5d96-5806-87ea-a2cc038e3615', 'f82aa340-3e9b-53be-8591-c2da8c0d2616');

-- 3) Delete the 5 similar mode rows (game_modes.status only allows active/coming_soon,
--    and 'coming_soon' would still show them as cards — the user asked for removal).
DELETE FROM game_modes WHERE slug IN ('guess-the-template','guess-the-character','speed-round','guess-the-meme-sound','guess-the-video');

-- Verification (expect: questions 35, answers 140, active modes 5).
SELECT (SELECT count(*) FROM questions) AS questions, (SELECT count(*) FROM answers) AS answers, (SELECT count(*) FROM game_modes WHERE status='active') AS active_modes;
SELECT game_mode, count(*) FROM questions GROUP BY game_mode ORDER BY game_mode;
