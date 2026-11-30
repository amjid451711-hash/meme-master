/**
 * Offline answer outbox (Stage 1, gate #7 — partial).
 *
 * When a submit fails with a NETWORK error mid-round, the answer is
 * saved on the phone (AsyncStorage) instead of being lost, and the
 * question is shown as "pending" rather than scored 0. The outbox
 * flushes itself whenever the network is proven back (a new session
 * starts successfully) and once more on the result screen, so a
 * transient drop does not lose the answer.
 *
 * What this does NOT do (honest limit, needs a server change):
 * a round cannot START offline — start-session needs the server, so
 * the game screen shows an honest offline error instead of faking a
 * round. And the server still judges the time limit on ITS clock
 * (now() - session.started_at), so a pending answer flushed after
 * its 30-second window comes back TIME_EXPIRED and scores 0 — the
 * same as answering too slowly while online. The outbox saves
 * answers lost to brief drops; it cannot rewind the clock.
 *
 * Anti-cheat / no-double-mint: each entry is keyed by
 * sessionId:questionId and is removed after exactly one terminal
 * outcome — submitted (200), duplicate (the server already has it:
 * its PRIMARY KEY rejected the second write, so no second coins),
 * or expired (0 points). A flush stops at the first network failure
 * and keeps the remaining entries for the next attempt. The app
 * never computes a score for a pending answer; only the server's
 * verdict is ever displayed or added to the totals.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { submitAnswer, GameServiceError, type SubmitResult } from './game';
import { getSupabase } from './supabase';

const STORAGE_KEY = 'mememaster.outbox.v1';

export interface OutboxEntry {
  sessionId: string;
  questionId: string;
  answerId: string;
  userId: string;
  mode: string;
  /** When the answer was tapped on the phone (for display only). */
  queuedAtMs: number;
}

export type FlushOutcome = 'submitted' | 'duplicate' | 'expired' | 'failed';

export interface FlushEntryResult {
  entry: OutboxEntry;
  outcome: FlushOutcome;
  /** Present only when outcome is 'submitted'. */
  result: SubmitResult | null;
}

export interface FlushSummary {
  results: FlushEntryResult[];
  /** True when every queued entry reached a terminal outcome. */
  fullyFlushed: boolean;
  /** True when the flush stopped early because the network is down. */
  stoppedByNetwork: boolean;
}

function entryKey(entry: OutboxEntry): string {
  return `${entry.sessionId}:${entry.questionId}`;
}

export async function loadQueue(): Promise<OutboxEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (e): e is OutboxEntry =>
        typeof e === 'object' &&
        e !== null &&
        typeof (e as OutboxEntry).sessionId === 'string' &&
        typeof (e as OutboxEntry).questionId === 'string' &&
        typeof (e as OutboxEntry).answerId === 'string',
    );
  } catch {
    return [];
  }
}

async function saveQueue(entries: OutboxEntry[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Storage failing means the queue cannot persist; the in-memory
    // game flow continues and the answer is lost honestly (it was
    // never shown as scored).
  }
}

/** Queue an answer that failed with a network error. Dedupes by session+question. */
export async function enqueueAnswer(entry: OutboxEntry): Promise<void> {
  const queue = await loadQueue();
  if (queue.some((e) => entryKey(e) === entryKey(entry))) return;
  queue.push(entry);
  await saveQueue(queue);
}

export async function outboxCount(): Promise<number> {
  return (await loadQueue()).length;
}

/**
 * Recover the server's verdict for an answer that was already recorded
 * (duplicate). Each question has its own session, so the session's
 * game_results row IS this answer's score (RLS: own rows are readable).
 * Returns null when the row cannot be read (network) or is missing.
 */
async function recoverResult(entry: OutboxEntry): Promise<SubmitResult | null> {
  const client = getSupabase();
  if (!client) return null;
  const { data, error } = await client
    .from('game_results')
    .select('score,correct_count,total_count,xp_earned,coins_earned')
    .eq('session_id', entry.sessionId)
    .eq('user_id', entry.userId)
    .maybeSingle();
  if (error || !data) return null;
  const row = data as {
    score?: unknown;
    correct_count?: unknown;
    total_count?: unknown;
    xp_earned?: unknown;
    coins_earned?: unknown;
  };
  return {
    correct: Number(row.correct_count ?? 0) === 1,
    points: Number(row.score ?? 0),
    // The time/streak split is not stored per answer; only the totals
    // are recoverable, which is all the totals display needs.
    timeBonus: 0,
    streakBonus: 0,
    xpEarned: Number(row.xp_earned ?? 0),
    totalScore: Number(row.score ?? 0),
    coinsEarned: Number(row.coins_earned ?? 0),
    correctCount: Number(row.correct_count ?? 0),
    totalCount: Number(row.total_count ?? 0),
  };
}

/**
 * Flush the queue in order. Each entry is submitted once; on a terminal
 * outcome it is removed, on a network failure the flush stops and the
 * remaining entries stay queued for the next attempt.
 */
export async function flushOutbox(): Promise<FlushSummary> {
  const queue = await loadQueue();
  const results: FlushEntryResult[] = [];
  let stoppedByNetwork = false;

  for (const entry of queue) {
    try {
      const result = await submitAnswer(entry.sessionId, entry.questionId, entry.answerId);
      results.push({ entry, outcome: 'submitted', result });
      await saveQueue((await loadQueue()).filter((e) => entryKey(e) !== entryKey(entry)));
    } catch (e) {
      const kind = e instanceof GameServiceError ? e.kind : 'unknown';
      if (kind === 'duplicate') {
        // The server already recorded this answer (its PRIMARY KEY
        // rejected the second write) — finalised, no second coins.
        // Recover the true verdict from the session's game_results
        // row so the round totals show the real score.
        const recovered = await recoverResult(entry);
        results.push({ entry, outcome: 'duplicate', result: recovered });
        await saveQueue((await loadQueue()).filter((e) => entryKey(e) !== entryKey(entry)));
      } else if (kind === 'time_expired') {
        // The window closed before the answer arrived — 0 points,
        // same as answering too slowly while online.
        results.push({ entry, outcome: 'expired', result: null });
        await saveQueue((await loadQueue()).filter((e) => entryKey(e) !== entryKey(entry)));
      } else if (kind === 'network') {
        stoppedByNetwork = true;
        break;
      } else {
        // Session/not-signed-in/unknown: keep the entry and stop so a
        // retry can succeed later; do not mark it failed forever.
        stoppedByNetwork = false;
        break;
      }
    }
  }

  const remaining = await loadQueue();
  return { results, fullyFlushed: remaining.length === 0, stoppedByNetwork };
}
