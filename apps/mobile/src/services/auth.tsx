/**
 * Auth provider (Stage 1, Step 3) — Supabase Auth against the LIVE project.
 *
 * - Email sign-up / sign-in (password).
 * - Google + Apple OAuth via the PKCE flow: signInWithOAuth with
 *   skipBrowserRedirect, WebBrowser.openAuthSessionAsync, then
 *   exchangeCodeForSession. The redirect is `mememaster://auth/callback`
 *   (scheme from app.json) in a build and `exp://…` in Expo Go — BOTH
 *   must be allow-listed in Supabase Auth > URL Configuration >
 *   Redirect URLs, and the Google/Apple providers must be enabled there
 *   with real client IDs. Until that is done Supabase returns a
 *   "provider is not enabled" error, which is surfaced to the user
 *   instead of faked. Email auth works without any OAuth setup.
 * - Username uniqueness is checked against public.users (citext) and
 *   claimed with an UPDATE; the users/profiles rows are created
 *   server-side by the handle_new_user trigger (migration 0003) the
 *   moment an auth.users row appears.
 * - Avatars are emoji stored in users.avatar_url for Stage 1 (uploading
 *   image avatars to Storage is a Stage 2 job).
 * - Delete account goes through the `delete-account` Edge Function
 *   (service-role delete of the auth user; public rows cascade). It is
 *   NOT a local clear. Until that function is deployed the call fails
 *   and the error is shown honestly.
 * - Level titles/XP math mirror packages/shared/src/game-logic.ts
 *   (xpForLevel is cumulative XP to complete a level; level 1 is 0–99
 *   XP). The shared package is not a mobile dependency yet, so the
 *   formula is duplicated here with this comment as the link — wiring
 *   the workspace dependency is a follow-up, not a silent drift.
 */
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { makeRedirectUri } from 'expo-auth-session';
import type { Session, User } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { getSupabase, isBackendConfigured } from './supabase';

WebBrowser.maybeCompleteAuthSession();

export const AVATAR_OPTIONS = ['😂', '🤣', '😎', '🤓', '🦄', '🐸', '👾', '🤖', '🎭', '🔥'] as const;

export interface AuthProfile {
  userId: string;
  email: string | null;
  username: string | null;
  displayName: string | null;
  avatarEmoji: string | null;
  bio: string | null;
  level: number;
  xp: number;
  coins: number;
  gamesPlayed: number;
  correctPct: number;
  bestScore: number;
  currentStreak: number;
  longestStreak: number;
  lastLoginDate: string | null;
  isVip: boolean;
}

export interface AuthValue {
  /** False until the first session check has finished. */
  loading: boolean;
  /** True when EXPO_PUBLIC_SUPABASE_* env vars are set. */
  backendConfigured: boolean;
  session: Session | null;
  user: User | null;
  profile: AuthProfile | null;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  /** Resolves with needsEmailConfirmation when Supabase asks the user to confirm their email first. */
  signUpWithEmail: (email: string, password: string) => Promise<{ needsEmailConfirmation: boolean }>;
  signInWithOAuth: (provider: 'google' | 'apple') => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  checkUsernameAvailable: (username: string) => Promise<boolean>;
  claimUsername: (username: string, displayName: string, avatarEmoji: string) => Promise<void>;
  updateProfile: (patch: { displayName?: string; avatarEmoji?: string; bio?: string }) => Promise<void>;
  claimDailyReward: () => Promise<{ alreadyClaimed: boolean; coins: number; streak: number }>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

export function validateUsername(username: string): string | null {
  const name = username.trim().toLowerCase();
  if (name.length < 3) return 'Username must be at least 3 characters.';
  if (name.length > 20) return 'Username must be at most 20 characters.';
  if (!USERNAME_RE.test(name)) return 'Use only lowercase letters, numbers and underscores.';
  return null;
}

/** Level for total XP. Mirrors packages/shared/src/game-logic.ts. */
export function levelForXp(xp: number): number {
  const total = Math.max(0, Math.floor(xp));
  const xpForLevel = (level: number) => (100 * level * (level + 1)) / 2;
  let level = 1;
  while (total >= xpForLevel(level)) level += 1;
  return level;
}

export function levelTitleForLevel(level: number): string {
  if (level >= 100) return 'Meme God';
  if (level >= 50) return 'Meme Legend';
  if (level >= 20) return 'Meme Master';
  if (level >= 10) return 'Meme Expert';
  if (level >= 5) return 'Meme Explorer';
  return 'Meme Beginner';
}

function requireClient() {
  const client = getSupabase();
  if (!client) throw new Error('Backend not configured — set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env.');
  return client;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AuthProfile | null>(null);
  const exchangingRef = useRef(false);

  const fetchProfile = useCallback(async (userId: string, email: string | null): Promise<AuthProfile | null> => {
    const client = getSupabase();
    if (!client) return null;
    // The handle_new_user trigger (migration 0003) creates these rows on
    // sign-up; retry once in case the trigger has not landed yet.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const [{ data: userRow }, { data: profileRow }] = await Promise.all([
        client.from('users').select('username, display_name, avatar_url, is_vip').eq('id', userId).maybeSingle(),
        client.from('profiles')
          .select('level, xp, coins, games_played, correct_pct, best_score, current_streak, longest_streak, last_login_date, bio')
          .eq('user_id', userId)
          .maybeSingle(),
      ]);
      if (userRow || profileRow) {
        return {
          userId,
          email,
          username: userRow?.username ?? null,
          displayName: userRow?.display_name ?? null,
          avatarEmoji: userRow?.avatar_url ?? null,
          bio: profileRow?.bio ?? null,
          level: profileRow?.level ?? 1,
          xp: profileRow?.xp ?? 0,
          coins: profileRow?.coins ?? 0,
          gamesPlayed: profileRow?.games_played ?? 0,
          correctPct: Number(profileRow?.correct_pct ?? 0),
          bestScore: profileRow?.best_score ?? 0,
          currentStreak: profileRow?.current_streak ?? 0,
          longestStreak: profileRow?.longest_streak ?? 0,
          lastLoginDate: profileRow?.last_login_date ?? null,
          isVip: userRow?.is_vip ?? false,
        };
      }
      await new Promise((resolve) => setTimeout(resolve, 800));
    }
    return null;
  }, []);

  const loadSession = useCallback(async () => {
    const client = getSupabase();
    if (!client) {
      setSession(null);
      setProfile(null);
      setLoading(false);
      return;
    }
    const { data } = await client.auth.getSession();
    setSession(data.session);
    if (data.session?.user) {
      setProfile(await fetchProfile(data.session.user.id, data.session.user.email ?? null));
    } else {
      setProfile(null);
    }
    setLoading(false);
  }, [fetchProfile]);

  useEffect(() => {
    loadSession();
    const client = getSupabase();
    if (!client) return undefined;
    const { data: listener } = client.auth.onAuthStateChange(async (_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) {
        setProfile(await fetchProfile(nextSession.user.id, nextSession.user.email ?? null));
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    // Deep-link return (e.g. if the OS delivers the OAuth callback to the
    // app instead of openAuthSessionAsync returning it): exchange the code.
    const linkSub = Linking.addEventListener('url', async ({ url }) => {
      const { queryParams } = Linking.parse(url);
      const code = queryParams?.code;
      if (typeof code !== 'string' || exchangingRef.current) return;
      exchangingRef.current = true;
      try {
        await client.auth.exchangeCodeForSession(code);
      } catch {
        // The caller (openAuthSessionAsync path) may already have exchanged
        // it; a failed exchange here is not fatal.
      } finally {
        exchangingRef.current = false;
      }
    });
    return () => {
      listener.subscription.unsubscribe();
      linkSub.remove();
    };
  }, [loadSession, fetchProfile]);

  const value = useMemo<AuthValue>(() => {
    const signInWithEmail = async (email: string, password: string) => {
      const client = requireClient();
      const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
    };

    const signUpWithEmail = async (email: string, password: string) => {
      const client = requireClient();
      const { data, error } = await client.auth.signUp({ email: email.trim(), password });
      if (error) throw error;
      return { needsEmailConfirmation: !data.session };
    };

    const signInWithOAuth = async (provider: 'google' | 'apple') => {
      const client = requireClient();
      const redirectTo = makeRedirectUri({ path: 'auth/callback' });
      const { data, error } = await client.auth.signInWithOAuth({
        provider,
        options: { redirectTo, skipBrowserRedirect: true },
      });
      if (error) throw error;
      if (!data.url) throw new Error('Supabase did not return an OAuth URL.');
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success') return; // user cancelled the browser flow
      const { queryParams } = Linking.parse(result.url);
      if (typeof queryParams?.error === 'string') {
        throw new Error(typeof queryParams.error_description === 'string' ? queryParams.error_description : queryParams.error);
      }
      const code = queryParams?.code;
      if (typeof code !== 'string') throw new Error('No auth code returned — check the Supabase redirect URL allow-list.');
      const { error: exchangeError } = await client.auth.exchangeCodeForSession(code);
      if (exchangeError) throw exchangeError;
    };

    const signOut = async () => {
      const client = getSupabase();
      if (client) await client.auth.signOut();
      setSession(null);
      setProfile(null);
    };

    const refreshProfile = async () => {
      if (!session?.user) return;
      setProfile(await fetchProfile(session.user.id, session.user.email ?? null));
    };

    const checkUsernameAvailable = async (username: string): Promise<boolean> => {
      const client = requireClient();
      const name = username.trim().toLowerCase();
      const { data, error } = await client.from('users').select('id').eq('username', name).maybeSingle();
      if (error) throw error;
      if (!data) return true;
      return data.id === session?.user.id; // own current username counts as available
    };

    const claimUsername = async (username: string, displayName: string, avatarEmoji: string) => {
      const client = requireClient();
      if (!session?.user) throw new Error('Sign in first.');
      const validationError = validateUsername(username);
      if (validationError) throw new Error(validationError);
      const name = username.trim().toLowerCase();
      if (!(await checkUsernameAvailable(name))) throw new Error('That username is already taken.');
      const { error } = await client
        .from('users')
        .update({ username: name, display_name: displayName.trim() || name, avatar_url: avatarEmoji })
        .eq('id', session.user.id);
      if (error) {
        // Postgrest returns 23505 on the citext UNIQUE constraint.
        if (String((error as { code?: string }).code) === '23505') throw new Error('That username is already taken.');
        throw error;
      }
      await refreshProfile();
    };

    const updateProfile = async (patch: { displayName?: string; avatarEmoji?: string; bio?: string }) => {
      const client = requireClient();
      if (!session?.user) throw new Error('Sign in first.');
      if (patch.displayName !== undefined || patch.avatarEmoji !== undefined) {
        const { error } = await client
          .from('users')
          .update({
            ...(patch.displayName !== undefined ? { display_name: patch.displayName.trim() } : {}),
            ...(patch.avatarEmoji !== undefined ? { avatar_url: patch.avatarEmoji } : {}),
          })
          .eq('id', session.user.id);
        if (error) throw error;
      }
      if (patch.bio !== undefined) {
        const { error } = await client.from('profiles').update({ bio: patch.bio }).eq('user_id', session.user.id);
        if (error) throw error;
      }
      await refreshProfile();
    };

    const claimDailyReward = async () => {
      const client = requireClient();
      if (!session) throw new Error('Sign in first.');
      const { data, error } = await client.functions.invoke('grant-daily-reward', { body: {} });
      if (error) throw error;
      await refreshProfile();
      return {
        alreadyClaimed: Boolean(data?.already_claimed),
        coins: Number(data?.coins ?? 0),
        streak: Number(data?.streak ?? 0),
      };
    };

    const deleteAccount = async () => {
      const client = requireClient();
      if (!session) throw new Error('Sign in first.');
      const { data, error } = await client.functions.invoke('delete-account', { body: {} });
      if (error) {
        throw new Error(
          'Account deletion is not available yet — the delete-account service has not been deployed. Your account was NOT deleted.',
        );
      }
      if (!data?.deleted) throw new Error('Account deletion did not complete — your account was NOT deleted.');
      await client.auth.signOut();
      setSession(null);
      setProfile(null);
    };

    return {
      loading,
      backendConfigured: isBackendConfigured,
      session,
      user: session?.user ?? null,
      profile,
      signInWithEmail,
      signUpWithEmail,
      signInWithOAuth,
      signOut,
      refreshProfile,
      checkUsernameAvailable,
      claimUsername,
      updateProfile,
      claimDailyReward,
      deleteAccount,
    };
  }, [loading, session, profile, fetchProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside <AuthProvider>');
  return auth;
}
