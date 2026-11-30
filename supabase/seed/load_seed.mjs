// ============================================================================
// MEME MASTER — seed loader: seed_questions.json -> Supabase
// -----------------------------------------------------------------------------
// REQUIRES A LIVE PROJECT — NOT RUN. Do not run this until a Supabase
// project exists, migration 0001 has been applied, and the env vars below
// are set. It has NOT been executed against any database.
//
// Usage (from the repo root, after `npm i @supabase/supabase-js`):
//   SUPABASE_URL=https://<project-ref>.supabase.co \
//   SUPABASE_SERVICE_ROLE_KEY=<service-role key> \
//   node supabase/seed/load_seed.mjs
//
// What it does:
//   * Reads seed_questions.json (150 questions, 10 modes x 15).
//   * Resolves each question's `category` slug to meme_categories.id.
//   * Inserts the question into `questions` (is_active = true AND
//     is_approved = true). The RLS policy on questions requires both for
//     public reads. This initial batch is approved because it is the
//     original, admin-reviewed Stage 1 seed set (see docs/DATABASE_SCHEMA.md
//     — admin approval is the gate). FUTURE community submissions must be
//     loaded with is_approved = false and approved in the admin dashboard;
//     do not reuse this flag for unreviewed content.
//   * Inserts its 4 options into `answers` with sort_order 0-3 and
//     is_correct = true only for correct_index.
//   * Skips a question whose exact question_text already exists (safe to
//     re-run). Prints a summary and exits non-zero on any failure.
// ============================================================================

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const __dirname = dirname(fileURLToPath(import.meta.url));

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error(
    "Missing env: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (service-role key, never the anon key).",
  );
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const questions = JSON.parse(
  readFileSync(join(__dirname, "seed_questions.json"), "utf-8"),
);

// Resolve category slugs -> ids once.
const { data: categories, error: catError } = await supabase
  .from("meme_categories")
  .select("id, slug");
if (catError) {
  console.error("Failed to read meme_categories:", catError.message);
  process.exit(1);
}
const categoryIdBySlug = Object.fromEntries(
  categories.map((c) => [c.slug, c.id]),
);

let inserted = 0;
let skipped = 0;
let failed = 0;

for (const q of questions) {
  const categoryId = categoryIdBySlug[q.category];
  if (!categoryId) {
    console.error(`Unknown category slug "${q.category}" — skipping question.`);
    failed++;
    continue;
  }

  // Idempotency: skip if this exact question text already exists.
  const { data: existing } = await supabase
    .from("questions")
    .select("id")
    .eq("question_text", q.question_text)
    .maybeSingle();
  if (existing) {
    skipped++;
    continue;
  }

  const { data: question, error: qError } = await supabase
    .from("questions")
    .insert({
      game_mode: q.game_mode,
      category_id: categoryId,
      language: q.language,
      difficulty: q.difficulty,
      question_text: q.question_text,
      question_type: q.question_type ?? "mcq",
      time_limit_sec: q.time_limit_sec,
      points: q.points,
      explanation: q.explanation,
      is_active: true,
      // Initial admin-approved seed batch only (see header comment).
      is_approved: true,
      is_new: false,
      is_trending: false,
    })
    .select("id")
    .single();

  if (qError || !question) {
    console.error(`Insert failed for "${q.question_text.slice(0, 60)}...":`, qError?.message);
    failed++;
    continue;
  }

  const { error: aError } = await supabase.from("answers").insert(
    q.options.map((text, i) => ({
      question_id: question.id,
      answer_text: text,
      is_correct: i === q.correct_index,
      sort_order: i,
    })),
  );
  if (aError) {
    console.error(`Answers insert failed for question ${question.id}:`, aError.message);
    failed++;
    continue;
  }
  inserted++;
}

console.log(
  `Done. inserted=${inserted} skipped=${skipped} failed=${failed} total=${questions.length}`,
);
if (failed > 0) process.exit(1);
