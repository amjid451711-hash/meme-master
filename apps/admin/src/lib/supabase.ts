import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase client for the admin app — skeleton (Stage 1 Step 1).
 *
 * The client is created lazily and ONLY from environment variables:
 *   NEXT_PUBLIC_SUPABASE_URL
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY
 *
 * No secrets are stored here. The service role key is NEVER used in
 * this app (or in the mobile app) — server-only, in Edge Functions.
 *
 * Auth / role checks are wired in Step 3; until then this helper only
 * proves the env vars exist and returns a client.
 */
let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (client) return client;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      'Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and ' +
        'NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local (see .env.example). ' +
        'Admin login connects to Supabase in Step 3 — not wired yet.',
    );
  }

  client = createClient(url, anonKey);
  return client;
}
