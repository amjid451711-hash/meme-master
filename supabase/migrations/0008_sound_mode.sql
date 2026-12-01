-- MEME MASTER 0008 — sound mode returns with NEW content (2026-12-01).
-- User decision: a PUBG-style sound game — a meme sound plays, 3 meme
-- options, guess which meme the sound belongs to. The old
-- guess-the-meme-sound row was deleted by 0007 (it repeated the 20
-- picture formats); it returns here with 5 NEW sound-memes that appear
-- in NO other mode (Hansny Wala, Baji, Sad Trombone, Airhorn,
-- Record Scratch) — 5 questions, 3 options each. Sounds are real CC0
-- recordings or generated speech (no ripped viral clips); photos are
-- real stock photos — see apps/mobile/assets/sounds/SOURCES.md.
-- No real players yet, so no balances move.

-- Re-add the mode row (same slug as the original 0001 seed).
INSERT INTO game_modes (slug, name, description, icon, has_timer, min_players, max_players, status) VALUES
  ('guess-the-meme-sound', 'Guess the Meme Sound', 'Hear the meme sound and name the meme it belongs to.', '🔊', true, 1, 1, 'active')
ON CONFLICT (slug) DO NOTHING;

-- 5 sound questions + 15 answers (deterministic UUIDv5 ids, same as
-- supabase/seed/seed_questions.sql — ON CONFLICT DO NOTHING).
-- question_type is 'mcq': the DB CHECK (0001) only allows
-- mcq/true_false/emoji/ordering/spot_difference — 'audio' is NOT a
-- valid question_type (it is only valid for media_type), and the first
-- 0008 run failed on it 2026-12-01. The app plays the sound by game
-- mode, not by question_type, so 'mcq' changes nothing in the app.
INSERT INTO questions (id, game_mode, category_id, language, difficulty, question_text, question_type, time_limit_sec, points, explanation, is_active, is_approved) VALUES ('1d43be89-e63e-53e6-beec-8b71f28878e0', 'guess-the-meme-sound', (SELECT id FROM meme_categories WHERE slug='trending'), 'en', 'easy', 'Listen to the sound and guess which meme it is! 🔊', 'mcq', 30, 100, 'This is the Hansny Wala meme sound — a big crowd laugh.', true, true) ON CONFLICT (id) DO NOTHING;
INSERT INTO answers (id, question_id, answer_text, is_correct, sort_order) VALUES ('1c2c2be0-34e5-5d41-9d93-3dc3fb1161ff', '1d43be89-e63e-53e6-beec-8b71f28878e0', 'Hansny Wala', true, 0) ON CONFLICT (id) DO NOTHING;
INSERT INTO answers (id, question_id, answer_text, is_correct, sort_order) VALUES ('b96de56c-57db-5d83-910c-cfc4a328674d', '1d43be89-e63e-53e6-beec-8b71f28878e0', 'Baji', false, 1) ON CONFLICT (id) DO NOTHING;
INSERT INTO answers (id, question_id, answer_text, is_correct, sort_order) VALUES ('40a74b22-231d-57d4-965f-c8b92303cb94', '1d43be89-e63e-53e6-beec-8b71f28878e0', 'Sad Trombone', false, 2) ON CONFLICT (id) DO NOTHING;
INSERT INTO questions (id, game_mode, category_id, language, difficulty, question_text, question_type, time_limit_sec, points, explanation, is_active, is_approved) VALUES ('57512ff1-e82e-5e4a-8936-d13e908145d3', 'guess-the-meme-sound', (SELECT id FROM meme_categories WHERE slug='pakistani'), 'roman-ur', 'easy', 'Awaz suno aur pehchano — ye kis meme ki awaz hai? 🔊', 'mcq', 30, 100, 'This is the Baji meme sound — a funny elder-sister voice line in Roman Urdu.', true, true) ON CONFLICT (id) DO NOTHING;
INSERT INTO answers (id, question_id, answer_text, is_correct, sort_order) VALUES ('531a29ff-204e-5a2f-be56-0edc0f699be2', '57512ff1-e82e-5e4a-8936-d13e908145d3', 'Hansny Wala', false, 0) ON CONFLICT (id) DO NOTHING;
INSERT INTO answers (id, question_id, answer_text, is_correct, sort_order) VALUES ('62677656-0fb2-5155-b800-179d0c7a4257', '57512ff1-e82e-5e4a-8936-d13e908145d3', 'Baji', true, 1) ON CONFLICT (id) DO NOTHING;
INSERT INTO answers (id, question_id, answer_text, is_correct, sort_order) VALUES ('cfbea383-3c8a-5630-ae1f-70cdaafc4fa8', '57512ff1-e82e-5e4a-8936-d13e908145d3', 'Airhorn', false, 2) ON CONFLICT (id) DO NOTHING;
INSERT INTO questions (id, game_mode, category_id, language, difficulty, question_text, question_type, time_limit_sec, points, explanation, is_active, is_approved) VALUES ('ef3c83c8-720d-5dbc-a39e-f0e35cbb863e', 'guess-the-meme-sound', (SELECT id FROM meme_categories WHERE slug='classic'), 'en', 'medium', 'A sad sound plays after a big fail. Which meme sound is it? 🔊', 'mcq', 25, 200, 'This is the Sad Trombone meme sound — the classic ''wah wah wah'' after a fail.', true, true) ON CONFLICT (id) DO NOTHING;
INSERT INTO answers (id, question_id, answer_text, is_correct, sort_order) VALUES ('5f7e52b2-6b26-5951-a1e2-14519fe10f03', 'ef3c83c8-720d-5dbc-a39e-f0e35cbb863e', 'Record Scratch', false, 0) ON CONFLICT (id) DO NOTHING;
INSERT INTO answers (id, question_id, answer_text, is_correct, sort_order) VALUES ('1a524247-1d13-5230-a8ee-ed10c64f7525', 'ef3c83c8-720d-5dbc-a39e-f0e35cbb863e', 'Sad Trombone', true, 1) ON CONFLICT (id) DO NOTHING;
INSERT INTO answers (id, question_id, answer_text, is_correct, sort_order) VALUES ('fe9653b8-84aa-5284-a5a4-5daf4acff273', 'ef3c83c8-720d-5dbc-a39e-f0e35cbb863e', 'Hansny Wala', false, 2) ON CONFLICT (id) DO NOTHING;
INSERT INTO questions (id, game_mode, category_id, language, difficulty, question_text, question_type, time_limit_sec, points, explanation, is_active, is_approved) VALUES ('4cbf06ff-4c5a-579c-90fc-7f39d3812514', 'guess-the-meme-sound', (SELECT id FROM meme_categories WHERE slug='trending'), 'en', 'medium', 'A loud hype sound blasts out. Which meme sound is it? 🔊', 'mcq', 25, 200, 'This is the Airhorn meme sound — the classic hype blast.', true, true) ON CONFLICT (id) DO NOTHING;
INSERT INTO answers (id, question_id, answer_text, is_correct, sort_order) VALUES ('f6bb0401-c83e-5374-a912-d5086cc86f01', '4cbf06ff-4c5a-579c-90fc-7f39d3812514', 'Sad Trombone', false, 0) ON CONFLICT (id) DO NOTHING;
INSERT INTO answers (id, question_id, answer_text, is_correct, sort_order) VALUES ('cbfa1c13-2598-5d9c-8520-8d0bf4a3eaa9', '4cbf06ff-4c5a-579c-90fc-7f39d3812514', 'Airhorn', true, 1) ON CONFLICT (id) DO NOTHING;
INSERT INTO answers (id, question_id, answer_text, is_correct, sort_order) VALUES ('cf37e552-afce-58f6-b7e0-dc80be316ee2', '4cbf06ff-4c5a-579c-90fc-7f39d3812514', 'Baji', false, 2) ON CONFLICT (id) DO NOTHING;
INSERT INTO questions (id, game_mode, category_id, language, difficulty, question_text, question_type, time_limit_sec, points, explanation, is_active, is_approved) VALUES ('e48c3c70-7a87-53a9-9ec2-00de8705bfb2', 'guess-the-meme-sound', (SELECT id FROM meme_categories WHERE slug='classic'), 'ur', 'hard', 'یہ آواز سنو — یہ کس میم کی آواز ہے؟ 🔊', 'mcq', 25, 300, 'This is the Record Scratch meme sound — the classic ''wait a minute'' moment.', true, true) ON CONFLICT (id) DO NOTHING;
INSERT INTO answers (id, question_id, answer_text, is_correct, sort_order) VALUES ('7275ae54-e7c9-5dfd-904e-ee1aa934e4b0', 'e48c3c70-7a87-53a9-9ec2-00de8705bfb2', 'Airhorn', false, 0) ON CONFLICT (id) DO NOTHING;
INSERT INTO answers (id, question_id, answer_text, is_correct, sort_order) VALUES ('1c61aab8-c694-5c34-b816-6d9341cbf862', 'e48c3c70-7a87-53a9-9ec2-00de8705bfb2', 'Baji', false, 1) ON CONFLICT (id) DO NOTHING;
INSERT INTO answers (id, question_id, answer_text, is_correct, sort_order) VALUES ('c5d74ff3-4712-5067-8899-39d4f4ea6599', 'e48c3c70-7a87-53a9-9ec2-00de8705bfb2', 'Record Scratch', true, 2) ON CONFLICT (id) DO NOTHING;

-- Verification (expect: questions 40, answers 155, active modes 6).
SELECT (SELECT count(*) FROM questions) AS questions, (SELECT count(*) FROM answers) AS answers, (SELECT count(*) FROM game_modes WHERE status='active') AS active_modes;
SELECT game_mode, count(*) FROM questions GROUP BY game_mode ORDER BY game_mode;
