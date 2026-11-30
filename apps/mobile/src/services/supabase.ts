/**
 * Supabase client (Stage 1, Step 3 — live backend wiring).
 *
 * Live project: meme-master, ref owzfpenjxdubaliycufn,
 * https://owzfpenjxdubaliycufn.supabase.co, ap-southeast-1, Free plan.
 * Reads ONLY the public client env vars (EXPO_PUBLIC_SUPABASE_URL /
 * EXPO_PUBLIC_SUPABASE_ANON_KEY). No secret keys in frontend code, ever.
 * If the env vars are missing the app still renders — getSupabase()
 * returns null and auth screens explain that the backend is not
 * configured. Real Auth / data wiring is this step (Step 3).
 *
 * Session persistence: AsyncStorage (required — without it Supabase
 * cannot persist the session or the PKCE verifier across app restarts,
 * and OAuth would never complete). flowType 'pkce' is required for
 * OAuth in native apps; detectSessionInUrl is false because React
 * Native has no URL to detect a session from.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/**
 * SSR-safe storage (2026-11-30): the Expo dev server statically renders
 * the web root in Node, where `window` does not exist. AsyncStorage's web
 * implementation touches `window.localStorage` on getItem, so Supabase's
 * initial session load crashed the whole dev server with
 * "ReferenceError: window is not defined". During that server render we
 * no-op storage (no session exists there anyway); in a real browser and
 * on iOS/Android the real AsyncStorage is used untouched.
 * NOTE: the guard is Platform.OS === 'web' AND window missing — React
 * Native has no `window` global either, so a bare `typeof window`
 * check would wrongly disable session persistence on phones.
 */
const isServerRender = Platform.OS === 'web' && typeof window === 'undefined';
const safeStorage = {
  getItem: (key: string): Promise<string | null> =>
    isServerRender ? Promise.resolve(null) : AsyncStorage.getItem(key),
  setItem: (key: string, value: string): Promise<void> =>
    isServerRender ? Promise.resolve() : AsyncStorage.setItem(key, value),
  removeItem: (key: string): Promise<void> =>
    isServerRender ? Promise.resolve() : AsyncStorage.removeItem(key),
};

let client: SupabaseClient | null = null;

if (url && anonKey) {
  client = createClient(url, anonKey, {
    auth: {
      storage: safeStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
  });
} else {
  // Deliberately a warning, not a crash: the app must still render
  // with no backend configured (e.g. before .env is filled in).
  console.warn(
    '[supabase] EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY not set — running without a backend.',
  );
}

/** True when the live backend is configured (env vars present). */
export const isBackendConfigured = client !== null;

/** Null-safe getter: returns the client, or null when no backend is configured. */
export function getSupabase(): SupabaseClient | null {
  return client;
}

export const supabase = client;
