// ============================================================================
// MEME MASTER — Edge Function: submit-answer
// -----------------------------------------------------------------------------
// Written, NOT deployed or tested against a live Supabase project.
// No live project or real credentials are involved here.
//
// Flow (server-authoritative scoring — the client NEVER writes its own
// score or coins):
//   1. Authenticate the caller from the `Authorization: Bearer <JWT>` header
//      via supabase.auth.getUser().
//   2. Parse { session_id, question_id, answer_id, answered_at_ms }.
//      No client-supplied score is accepted — there is no score field.
//   3. Call the single Postgres RPC `submit_answer_tx` (migration 0002)
//      with the SERVICE-ROLE client. The RPC, in one transaction:
//        - verifies the session belongs to the user and is still active
//        - verifies the question is active and the answer belongs to it
//        - rejects duplicate submissions (409)
//        - rejects answers past the question time limit, judged on the
//          SERVER clock (400)
//        - scores server-side per packages/shared/src/game-logic.ts:
//          base by difficulty (easy 100 / medium 200 / hard 300 /
//          expert 500) + time bonus up to 50% of base + streak bonus
//          (+10 per consecutive correct answer beyond the first, capped
//          at +100) + coins by difficulty (5/10/15/25) + 1 XP per 10 points
//        - inserts answer_submissions, upserts game_results, and on a
//          correct answer inserts a coin transaction and updates the
//          profiles coins/xp display cache
//   4. Map RPC errors to HTTP status codes and return the result JSON.
//
// Env vars required at deploy time (set in the Supabase dashboard):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
// ============================================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// Map the RPC's machine-readable exception messages to HTTP statuses.
function rpcErrorToResponse(message: string): Response {
  if (message.includes("DUPLICATE_SUBMISSION")) {
    return json({ error: "duplicate_submission", message: "This question was already answered in this session." }, 409);
  }
  if (message.includes("TIME_EXPIRED")) {
    return json({ error: "time_expired", message: "The time limit for this question has expired." }, 400);
  }
  if (message.includes("SESSION_NOT_FOUND")) {
    return json({ error: "session_not_found", message: "Session not found or does not belong to you." }, 404);
  }
  if (message.includes("SESSION_NOT_ACTIVE")) {
    return json({ error: "session_not_active", message: "This session is no longer active." }, 400);
  }
  if (message.includes("QUESTION_NOT_FOUND") || message.includes("ANSWER_NOT_FOUND")) {
    return json({ error: "not_found", message: "Question or answer not found." }, 404);
  }
  if (message.includes("QUESTION_NOT_ACTIVE")) {
    return json({ error: "question_not_active", message: "This question is no longer active." }, 400);
  }
  console.error("submit-answer: unexpected RPC error:", message);
  return json({ error: "internal_error", message: "Could not submit the answer." }, 500);
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }

  // 1. Authenticate the caller from the Authorization header.
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return json({ error: "unauthorized", message: "Missing Authorization header." }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  // User-scoped client (anon key is not needed here: getUser only verifies
  // the JWT against the Auth API).
  const userClient = createClient(supabaseUrl, serviceRoleKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: userError } = await userClient.auth.getUser(
    authHeader.replace("Bearer ", ""),
  );
  if (userError || !user) {
    return json({ error: "unauthorized", message: "Invalid or expired token." }, 401);
  }

  // 2. Parse the body. NOTE: no `score` field is read — a client-supplied
  // score is never accepted; scoring happens server-side in the RPC.
  let body: {
    session_id?: string;
    question_id?: string;
    answer_id?: string;
    answered_at_ms?: number;
  };
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad_request", message: "Request body must be valid JSON." }, 400);
  }
  const { session_id, question_id, answer_id, answered_at_ms } = body;
  if (!session_id || !question_id || !answer_id) {
    return json({
      error: "bad_request",
      message: "session_id, question_id and answer_id are required.",
    }, 400);
  }

  // 3. One atomic RPC call (service role) does all validation, scoring
  // and writes. See supabase/migrations/0002_submit_answer_rpc.sql.
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await adminClient.rpc("submit_answer_tx", {
    p_session_id: session_id,
    p_question_id: question_id,
    p_answer_id: answer_id,
    p_user_id: user.id,
    p_answered_at_ms: typeof answered_at_ms === "number" ? answered_at_ms : null,
  });

  if (error) {
    return rpcErrorToResponse(error.message);
  }

  // 4. Return the server-computed result.
  return json({
    correct: data.correct,
    points: data.points,
    time_bonus: data.time_bonus,
    streak_bonus: data.streak_bonus,
    xp_earned: data.xp_earned,
    total_score: data.total_score,
    coins_earned: data.coins_earned,
    correct_count: data.correct_count,
    total_count: data.total_count,
  });
});
