// ============================================================================
// MEME MASTER — Edge Function: delete-account
// -----------------------------------------------------------------------------
// Live project: meme-master, ref owzfpenjxdubaliycufn, ap-southeast-1.
// Deploy with `supabase functions deploy delete-account` (see
// docs/LIVE_BACKEND_RUNBOOK.md for the access-token step).
//
// Flow:
//   1. Authenticate the caller from the `Authorization: Bearer <JWT>` header.
//   2. Delete the auth user with the SERVICE-ROLE admin API. The public
//      users row references auth.users ON DELETE CASCADE, and profiles /
//      game data reference public.users ON DELETE CASCADE, so the
//      player's profile, stats and coins go with it. Coin transactions
//      are part of the deleted user's ledger (they are not shared data).
//   3. Return { deleted: true }. The app then signs out locally.
//
// This is the ONLY supported delete path. There is no client-side delete:
// the app cannot delete its own auth user, and a local clear would be a
// fake delete. Until this function is deployed, the app's delete button
// fails with an honest "not deployed yet" message.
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

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(user.id);
  if (deleteError) {
    console.error("delete-account: deleteUser failed:", deleteError.message);
    return json({ error: "internal_error", message: "Could not delete the account." }, 500);
  }

  return json({ deleted: true });
});
