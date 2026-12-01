/**
 * Live catalog (Stage 1, Step 4) — Home + Play hub read from Supabase.
 *
 * Sources of truth in the live database (meme-master, ref
 * owzfpenjxdubaliycufn; migrations 0001–0008, seed verified 40
 * questions / 155 answers after the 2026-12-01 sound-mode return):
 *   meme_categories — 12 rows, ordered by sort_order.
 *   game_modes      — 20 rows; status 'active' means playable in
 *                     Stage 1. The DB is authoritative: its 6 active
 *                     modes are guess-the-meme, emoji-meme,
 *                     hidden-meme, complete-the-caption, true-or-false,
 *                     guess-the-meme-sound (returned 2026-12-01 with 5
 *                     new sound-memes by migration 0008).
 *                     (The 5 similar modes were removed 2026-12-01 by
 *                     migration 0007; meme-differences / meme-puzzle
 *                     are coming_soon in the DB even though an earlier
 *                     local list had them enabled — see
 *                     src/data/modes.ts.)
 *   questions       — live rows only (is_active AND is_approved);
 *                     counted per mode / per category. No invented
 *                     numbers anywhere: a count shown in the UI is
 *                     always a real count from this query.
 *   rewards         — daily_login rows (days 1–7) for the rewards strip.
 *   game_sessions   — the signed-in user's latest 'active' session
 *                     for Continue Playing (RLS: own rows only).
 *
 * There is NO notifications table in the Stage 1 schema, so Home shows
 * an honest empty state for notifications (Stage 2). There is no meme
 * library seeded yet, so "Trending" is ranked by live question count
 * per category — never by invented likes/views.
 *
 * Reads use the anon key via getSupabase(); when the backend is not
 * configured the hook reports backendConfigured=false and screens fall
 * back to the local built-in mode list with an honest note. Results are
 * cached in memory for 60s (shared by Home + Play hub); refresh()
 * forces a refetch.
 */
import { useCallback, useEffect, useState } from 'react';
import { getSupabase, isBackendConfigured } from './supabase';

export interface LiveCategory {
  id: string;
  slug: string;
  nameEn: string;
  nameUr: string | null;
  icon: string | null;
  isCountrySpecific: boolean;
  countryCode: string | null;
  sortOrder: number;
}

export interface LiveGameMode {
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  hasTimer: boolean;
  minPlayers: number;
  maxPlayers: number;
  status: 'active' | 'coming_soon';
}

export interface LiveReward {
  slug: string;
  coins: number;
  xp: number;
  dayNumber: number | null;
}

export interface LiveSession {
  id: string;
  gameMode: string;
  categoryId: string | null;
  difficulty: string | null;
  startedAt: string;
}

export interface CatalogData {
  categories: LiveCategory[];
  modes: LiveGameMode[];
  /** Live (active + approved) question counts, keyed by game_mode slug. */
  questionsByMode: Record<string, number>;
  /** Live question counts, keyed by category id. */
  questionsByCategory: Record<string, number>;
  totalQuestions: number;
  dailyRewards: LiveReward[];
  /** Latest unfinished session of the signed-in user, or null. */
  activeSession: LiveSession | null;
  backendConfigured: boolean;
}

const CACHE_TTL_MS = 60_000;

interface CacheEntry {
  key: string;
  at: number;
  promise: Promise<CatalogData>;
}

let cache: CacheEntry | null = null;

async function fetchCatalog(userId: string | null): Promise<CatalogData> {
  const client = getSupabase();
  if (!client) {
    return {
      categories: [],
      modes: [],
      questionsByMode: {},
      questionsByCategory: {},
      totalQuestions: 0,
      dailyRewards: [],
      activeSession: null,
      backendConfigured: false,
    };
  }

  const [categoriesRes, modesRes, questionsRes, rewardsRes] = await Promise.all([
    client
      .from('meme_categories')
      .select('id,slug,name_en,name_ur,icon,is_country_specific,country_code,sort_order')
      .eq('is_active', true)
      .order('sort_order'),
    client
      .from('game_modes')
      .select('slug,name,description,icon,has_timer,min_players,max_players,status'),
    client
      .from('questions')
      .select('game_mode,category_id')
      .eq('is_active', true)
      .eq('is_approved', true),
    client
      .from('rewards')
      .select('slug,coins,xp,day_number')
      .eq('type', 'daily_login')
      .eq('is_active', true)
      .order('day_number'),
  ]);

  const firstError =
    categoriesRes.error ?? modesRes.error ?? questionsRes.error ?? rewardsRes.error;
  if (firstError) throw new Error(firstError.message);

  const categories: LiveCategory[] = (categoriesRes.data ?? []).map((row) => ({
    id: String(row.id),
    slug: String(row.slug),
    nameEn: String(row.name_en),
    nameUr: (row.name_ur as string | null) ?? null,
    icon: (row.icon as string | null) ?? null,
    isCountrySpecific: Boolean(row.is_country_specific),
    countryCode: (row.country_code as string | null) ?? null,
    sortOrder: Number(row.sort_order ?? 0),
  }));

  const modes: LiveGameMode[] = (modesRes.data ?? []).map((row) => ({
    slug: String(row.slug),
    name: String(row.name),
    description: (row.description as string | null) ?? null,
    icon: (row.icon as string | null) ?? null,
    hasTimer: Boolean(row.has_timer),
    minPlayers: Number(row.min_players ?? 1),
    maxPlayers: Number(row.max_players ?? 1),
    status: row.status === 'active' ? 'active' : 'coming_soon',
  }));

  const questionsByMode: Record<string, number> = {};
  const questionsByCategory: Record<string, number> = {};
  for (const row of questionsRes.data ?? []) {
    const mode = String(row.game_mode);
    questionsByMode[mode] = (questionsByMode[mode] ?? 0) + 1;
    if (row.category_id) {
      const cat = String(row.category_id);
      questionsByCategory[cat] = (questionsByCategory[cat] ?? 0) + 1;
    }
  }

  const dailyRewards: LiveReward[] = (rewardsRes.data ?? []).map((row) => ({
    slug: String(row.slug),
    coins: Number(row.coins ?? 0),
    xp: Number(row.xp ?? 0),
    dayNumber: (row.day_number as number | null) ?? null,
  }));

  let activeSession: LiveSession | null = null;
  if (userId) {
    const sessionRes = await client
      .from('game_sessions')
      .select('id,game_mode,category_id,difficulty,started_at')
      .eq('user_id', userId)
      .eq('status', 'active')
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (sessionRes.error) throw new Error(sessionRes.error.message);
    if (sessionRes.data) {
      activeSession = {
        id: String(sessionRes.data.id),
        gameMode: String(sessionRes.data.game_mode),
        categoryId: (sessionRes.data.category_id as string | null) ?? null,
        difficulty: (sessionRes.data.difficulty as string | null) ?? null,
        startedAt: String(sessionRes.data.started_at),
      };
    }
  }

  return {
    categories,
    modes,
    questionsByMode,
    questionsByCategory,
    totalQuestions: (questionsRes.data ?? []).length,
    dailyRewards,
    activeSession,
    backendConfigured: true,
  };
}

function loadCatalog(userId: string | null): Promise<CatalogData> {
  const key = userId ?? 'anon';
  const now = Date.now();
  if (cache && cache.key === key && now - cache.at < CACHE_TTL_MS) return cache.promise;
  const promise = fetchCatalog(userId);
  cache = { key, at: now, promise };
  // A failed load must not poison the cache.
  promise.catch(() => {
    if (cache?.promise === promise) cache = null;
  });
  return promise;
}

export interface CatalogState {
  data: CatalogData | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

/**
 * Load the live catalog once (cached 60s); refresh() forces a refetch.
 * `loading` is derived (no data and no error yet) so the effect never
 * calls setState synchronously — the async fetch resolves into state
 * via its .then/.catch callbacks only.
 */
export function useCatalog(userId: string | null): CatalogState {
  const [data, setData] = useState<CatalogData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadCatalog(userId)
      .then((next) => {
        if (cancelled) return;
        setError(null);
        setData(next);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : 'Could not load the catalog.');
      });
    return () => {
      cancelled = true;
    };
  }, [userId, nonce]);

  const refresh = useCallback(() => {
    cache = null;
    setData(null);
    setError(null);
    setNonce((n) => n + 1);
  }, []);

  return { data, loading: data === null && error === null, error, refresh };
}

/** True when the live backend is configured (env vars present). */
export const isCatalogBackendConfigured = isBackendConfigured;
