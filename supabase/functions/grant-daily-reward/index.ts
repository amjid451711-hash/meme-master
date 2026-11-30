// ============================================================================
// MEME MASTER — Edge Function: grant-daily-reward
// -----------------------------------------------------------------------------
// Live project: meme-master, ref owzfpenjxdubaliycufn, ap-southeast-1.
// Deploy with `supabase functions deploy grant-daily-reward` (see
// docs/LIVE_BACKEND_RUNBOOK.md for the access-token step).
//
// Flow (atomic — fixed in Step 3, migration 0003):
//   1. Authenticate the caller from the `Authorization: Bearer <JWT>` header.
//   2. Call the single Postgres RPC `grant_daily_reward_tx` with the
//      SERVICE-ROLE client. The RPC locks the profile row, checks
//      last_login_date, computes the streak, looks up the day's reward,
//      inserts the coin transaction and updates the profile — all in ONE
//      transaction. Two concurrent first claims can no longer double-claim.
//   3. Return the RPC result.
//
// The previous version did the read / insert / update as separate
// service-role queries and could double-claim under concurrency. It is
// replaced by this version; do not deploy the old one.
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

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }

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

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await adminClient.rpc("grant_daily_reward_tx", {
    p_user_id: user.id,
  });

  if (error) {
    if (error.message.includes("PROFILE_NOT_FOUND")) {
      return json({ error: "profile_not_found", message: "No profile found for this user." }, 404);
    }
    if (error.message.includes("REWARD_NOT_CONFIGURED")) {
      return json({ error: "reward_not_configured", message: "No daily reward configured." }, 500);
    }
    console.error("grant-daily-reward: RPC error:", error.message);
    return json({ error: "internal_error", message: "Could not grant the daily reward." }, 500);
  }

  return json({
    already_claimed: data.already_claimed,
    coins: data.coins,
    streak: data.streak,
    day: data.day,
    balance_after: data.balance_after ?? undefined,
  });
});
