// ============================================================================
// MEME MASTER — Edge Function: start-session
// -----------------------------------------------------------------------------
// Written, NOT deployed or tested against a live Supabase project.
// Deploy with `supabase functions deploy start-session` (see
// docs/LIVE_BACKEND_RUNBOOK.md for the access-token step — deploy it
// together with submit-answer, grant-daily-reward and delete-account).
//
// WHY THIS EXISTS (found in Stage 1 Step 5): the submit-answer Edge
// Function needs an existing `active` game_sessions row, but the app
// cannot create one — migration 0001 deliberately gives `authenticated`
// no INSERT policy on game_sessions ("only the service_role key (Edge
// Functions) may write"), and no start-session function existed. So a
// round could never start. This function is the missing first step of
// the designed scoring path; it does NOT score anything itself.
//
// Flow:
//   1. Authenticate the caller from the `Authorization: Bearer <JWT>` header.
//   2. Validate game_mode is one of the live 'active' modes (else 404).
//   3. Insert one `game_sessions` row (service-role client, bypasses
//      RLS by design) with status 'active' and return its id.
//
// DESIGN NOTE — one session per QUESTION, not per round: the
// submit_answer_tx RPC (migration 0002) judges the time limit on the
// SERVER clock as `now() - session.started_at` vs the question's
// time_limit_sec. A single session for a whole 10-question round would
// make every question after the first TIME_EXPIRED. The app therefore
// starts one session per question, right when the question is shown,
// so the limit measures that question only. Round totals are the sum
// of the per-question server scores (each server-verified). If the RPC
// is ever changed to track per-question start times, the app can go
// back to one session per round — until then, do not "optimise" this
// away.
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

const DIFFICULTIES = new Set(["easy", "medium", "hard", "expert"]);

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

  // 2. Parse + validate the body.
  let body: {
    game_mode?: string;
    category_id?: string | null;
    difficulty?: string | null;
  };
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad_request", message: "Request body must be valid JSON." }, 400);
  }
  const { game_mode, category_id, difficulty } = body;
  if (!game_mode) {
    return json({ error: "bad_request", message: "game_mode is required." }, 400);
  }
  if (difficulty !== undefined && difficulty !== null && !DIFFICULTIES.has(difficulty)) {
    return json({ error: "bad_request", message: "difficulty must be easy, medium, hard or expert." }, 400);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 3. The mode must exist and be playable (status 'active').
  const { data: modeRow, error: modeError } = await adminClient
    .from("game_modes")
    .select("slug")
    .eq("slug", game_mode)
    .eq("status", "active")
    .maybeSingle();
  if (modeError) {
    console.error("start-session: game_modes lookup failed:", modeError.message);
    return json({ error: "internal_error", message: "Could not start the session." }, 500);
  }
  if (!modeRow) {
    return json({ error: "mode_not_available", message: "This game mode is not playable yet." }, 404);
  }

  // 4. Insert the session (service role bypasses RLS by design).
  const { data: session, error: insertError } = await adminClient
    .from("game_sessions")
    .insert({
      user_id: user.id,
      game_mode,
      category_id: category_id ?? null,
      difficulty: difficulty ?? null,
      status: "active",
    })
    .select("id")
    .single();
  if (insertError || !session) {
    console.error("start-session: insert failed:", insertError?.message);
    return json({ error: "internal_error", message: "Could not start the session." }, 500);
  }

  return json({ session_id: session.id });
});
