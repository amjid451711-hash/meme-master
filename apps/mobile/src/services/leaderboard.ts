/**
 * Live leaderboards (Stage 1, Step 6) — Compete tab reads from Supabase.
 *
 * Source of truth: `leaderboard_entries` (migration 0001), joined to
 * `users` for display name / username / avatar. Ranks are PUBLIC
 * (RLS: leaderboard_entries_select_all), so the anon key can read them.
 * The rows are written ONLY by the server — there is no client write
 * path, and the app never invents a player or a score.
 *
 * Scopes in the table: 'world' | 'friends' | 'country' | 'weekly' |
 * 'monthly'. Step 6 shows three tabs:
 *   World    — scope 'world', all-time (period_start IS NULL).
 *   Pakistan — scope 'country', country_code 'PK', all-time.
 *   Friends  — scope 'friends'. No friends system exists in Stage 1,
 *              so this is always empty; the screen says so honestly.
 * Weekly / monthly scopes exist in the DB but no scheduled refresh job
 * populates any scope yet (that job is Stage 3), so until real games
 * are played every board is empty — and the UI says "no players
 * ranked yet" instead of showing fake rows.
 *
 * Per-mode boards are NOT possible in Stage 1: leaderboard_entries
 * has no game_mode column, and game_results is RLS own-rows-only, so
 * one player's results cannot be read by anyone else. A global
 * per-mode board needs a server-computed view or refresh job (Stage 3).
 *
 * Rank shown in the UI is the row's position in the score-ordered
 * list (1..100), not the stored `rank` column — that column is only
 * filled by the refresh job, which does not exist yet, so it is
 * null/stale for every row. Your own rank is your position in the
 * list when you are inside the top 100, else your stored rank when
 * present, else "not ranked yet".
 */
import { useCallback, useEffect, useState } from 'react';
import { getSupabase, isBackendConfigured } from './supabase';

export type LeaderboardScope = 'world' | 'country' | 'friends';

export interface LeaderboardEntry {
  userId: string;
  score: number;
  /** Display name (falls back to username, then 'Player'). */
  name: string;
  username: string | null;
  avatarEmoji: string | null;
  countryCode: string | null;
}

export interface LeaderboardData {
  entries: LeaderboardEntry[];
  /** The signed-in user's own entry in this scope, or null. */
  myEntry: { score: number; rank: number | null } | null;
  backendConfigured: boolean;
}

const TOP_N = 100;

/** Pakistan tab — the plan's "Pakistan Top 100". */
export const PAKISTAN_COUNTRY_CODE = 'PK';

interface RawEntryRow {
  user_id?: unknown;
  score?: unknown;
  users?: {
    display_name?: unknown;
    username?: unknown;
    avatar_url?: unknown;
    country_code?: unknown;
  } | null;
}

function toEntry(row: RawEntryRow): LeaderboardEntry | null {
  const userId = String(row.user_id ?? '');
  if (userId === '') return null;
  const user = row.users ?? null;
  const username = user?.username != null ? String(user.username) : null;
  const displayName = user?.display_name != null ? String(user.display_name) : '';
  return {
    userId,
    score: Number(row.score ?? 0),
    name: displayName !== '' ? displayName : (username ?? 'Player'),
    username,
    avatarEmoji: user?.avatar_url != null ? String(user.avatar_url) : null,
    countryCode: user?.country_code != null ? String(user.country_code) : null,
  };
}

async function fetchLeaderboard(
  scope: LeaderboardScope,
  userId: string | null,
): Promise<LeaderboardData> {
  const client = getSupabase();
  if (!client) {
    return { entries: [], myEntry: null, backendConfigured: false };
  }

  let query = client
    .from('leaderboard_entries')
    .select('user_id,score,users(display_name,username,avatar_url,country_code)')
    .eq('scope', scope)
    .is('period_start', null)
    .order('score', { ascending: false })
    .limit(TOP_N);
  if (scope === 'country') query = query.eq('country_code', PAKISTAN_COUNTRY_CODE);

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  const entries = ((data ?? []) as RawEntryRow[])
    .map(toEntry)
    .filter((e): e is LeaderboardEntry => e !== null);

  let myEntry: LeaderboardData['myEntry'] = null;
  if (userId) {
    const position = entries.findIndex((e) => e.userId === userId);
    if (position >= 0) {
      myEntry = { score: entries[position]?.score ?? 0, rank: position + 1 };
    } else {
      // Outside the top 100: fall back to the stored rank (written by
      // the refresh job when it exists), else "not ranked yet".
      let myQuery = client
        .from('leaderboard_entries')
        .select('score,rank')
        .eq('scope', scope)
        .eq('user_id', userId)
        .is('period_start', null);
      if (scope === 'country') myQuery = myQuery.eq('country_code', PAKISTAN_COUNTRY_CODE);
      const mine = await myQuery.maybeSingle();
      if (mine.error) throw new Error(mine.error.message);
      if (mine.data) {
        myEntry = {
          score: Number(mine.data.score ?? 0),
          rank: mine.data.rank != null ? Number(mine.data.rank) : null,
        };
      }
    }
  }

  return { entries, myEntry, backendConfigured: true };
}

export interface LeaderboardState {
  data: LeaderboardData | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

/**
 * Load one leaderboard scope (no caching — boards change as people
 * play; pull-to-refresh or the retry button refetches). `loading` is
 * derived (no data and no error yet) so the effect never calls
 * setState synchronously.
 */
export function useLeaderboard(scope: LeaderboardScope, userId: string | null): LeaderboardState {
  const [data, setData] = useState<LeaderboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchLeaderboard(scope, userId)
      .then((next) => {
        if (cancelled) return;
        setError(null);
        setData(next);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : 'Could not load the leaderboard.');
      });
    return () => {
      cancelled = true;
    };
  }, [scope, userId, nonce]);

  const refresh = useCallback(() => {
    setData(null);
    setError(null);
    setNonce((n) => n + 1);
  }, []);

  return { data, loading: data === null && error === null, error, refresh };
}

/** True when the live backend is configured (env vars present). */
export const isLeaderboardBackendConfigured = isBackendConfigured;
