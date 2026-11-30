/**
 * Live game service (Stage 1, Step 5) — rounds of real questions +
 * server-side scoring through the designed Edge Function path.
 *
 * Scoring path (the ONLY path — the app never computes or stores its
 * own score/coins):
 *   1. startSession()  -> `start-session` Edge Function. Creates one
 *      `game_sessions` row (service role; the app cannot insert into
 *      game_sessions — migration 0001 gives `authenticated` no INSERT
 *      policy there by design). One session PER QUESTION, not per round:
 *      submit_answer_tx judges the time limit on the server clock as
 *      now() - session.started_at, so a single session for a whole
 *      round would make every question after the first TIME_EXPIRED.
 *      The session is created right when the question is shown.
 *   2. submitAnswer()  -> `submit-answer` Edge Function, which calls
 *      submit_answer_tx (service role). The server checks the session,
 *      the question/answer, duplicates and the time limit, then scores
 *      per packages/shared/src/game-logic.ts (base easy 100 / medium 200 /
 *      hard 300 / expert 500 + time bonus up to 50% of base + streak bonus
 *      + coins by difficulty 5/10/15/25 + 1 XP per 10 points) and writes
 *      answer_submissions + game_results + coin_transactions in one
 *      transaction. No client-supplied score is ever accepted.
 *
 * Both functions are CODE ONLY until deployed (Supabase access token
 * needed — see docs/LIVE_BACKEND_RUNBOOK.md §D). Until then every call
 * fails with kind 'not_deployed' and the UI says so honestly; nothing
 * is scored locally and no fake score is ever shown as real.
 *
 * Questions are read with the anon key via getSupabase(): only rows
 * with is_active AND is_approved (the RLS gate). Answers come embedded
 * in the same query. The client necessarily sees is_correct while
 * rendering the options — that cannot inflate the server score, which
 * re-checks the submitted answer_id against the database.
 */
import { getSupabase } from './supabase';

/** Questions per round. The seed has 15 per mode; a round takes 10. */
export const ROUND_SIZE = 10;

export interface LiveAnswer {
  id: string;
  text: string;
  isCorrect: boolean;
  sortOrder: number;
}

export interface LiveQuestion {
  id: string;
  gameMode: string;
  categoryId: string | null;
  language: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'expert';
  questionText: string;
  questionType: string;
  mediaUrl: string | null;
  /** Seconds allowed for this question (from the DB row). */
  timeLimitSec: number;
  points: number;
  explanation: string | null;
  answers: LiveAnswer[];
}

/** Server-computed outcome of one submitted answer. */
export interface SubmitResult {
  correct: boolean;
  /** Server points for this answer (base + time + streak bonus, 0 if wrong). */
  points: number;
  timeBonus: number;
  streakBonus: number;
  /** XP for this answer: 1 per 10 points, rounded down (server rule). */
  xpEarned: number;
  /** Running total for this session (per-question session: this answer). */
  totalScore: number;
  coinsEarned: number;
  correctCount: number;
  totalCount: number;
}

export type GameServiceErrorKind =
  | 'not_signed_in'
  | 'not_deployed'
  | 'network'
  | 'duplicate'
  | 'time_expired'
  | 'session'
  | 'not_available'
  | 'unknown';

/** Typed error so the UI can explain exactly what went wrong. */
export class GameServiceError extends Error {
  kind: GameServiceErrorKind;
  constructor(kind: GameServiceErrorKind, message: string) {
    super(message);
    this.kind = kind;
  }
}

function shuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j] as T;
    arr[j] = tmp as T;
  }
  return arr;
}

function isDifficulty(value: unknown): value is LiveQuestion['difficulty'] {
  return value === 'easy' || value === 'medium' || value === 'hard' || value === 'expert';
}

/**
 * Fetch a shuffled round of live questions for a mode (active +
 * approved only), each with its 4 answers. Questions with missing or
 * malformed answers are dropped, never shown. Throws a plain Error on
 * a failed fetch; returns [] when the mode has no usable questions.
 */
export async function fetchRoundQuestions(
  mode: string,
  count: number = ROUND_SIZE,
): Promise<LiveQuestion[]> {
  const client = getSupabase();
  if (!client) throw new Error('Backend is not configured.');

  const { data, error } = await client
    .from('questions')
    .select(
      'id,game_mode,category_id,language,difficulty,question_text,question_type,media_url,time_limit_sec,points,explanation,answers(id,answer_text,is_correct,sort_order)',
    )
    .eq('game_mode', mode)
    .eq('is_active', true)
    .eq('is_approved', true);

  if (error) throw new Error(error.message);

  const questions: LiveQuestion[] = (data ?? [])
    .map((row) => {
      const answers: LiveAnswer[] = ((row.answers as unknown[] | null) ?? [])
        .map((a) => {
          const ans = a as { id?: unknown; answer_text?: unknown; is_correct?: unknown; sort_order?: unknown };
          return {
            id: String(ans.id ?? ''),
            text: String(ans.answer_text ?? ''),
            isCorrect: Boolean(ans.is_correct),
            sortOrder: Number(ans.sort_order ?? 0),
          };
        })
        .filter((a) => a.id !== '' && a.text !== '')
        .sort((a, b) => a.sortOrder - b.sortOrder);
      return {
        id: String(row.id),
        gameMode: String(row.game_mode),
        categoryId: (row.category_id as string | null) ?? null,
        language: String(row.language ?? 'en'),
        difficulty: isDifficulty(row.difficulty) ? row.difficulty : 'easy',
        questionText: String(row.question_text ?? ''),
        questionType: String(row.question_type ?? 'mcq'),
        mediaUrl: (row.media_url as string | null) ?? null,
        timeLimitSec: Math.max(5, Number(row.time_limit_sec ?? 30)),
        points: Number(row.points ?? 100),
        explanation: (row.explanation as string | null) ?? null,
        answers,
      };
    })
    // A playable question needs its 4 options and exactly one correct.
    .filter((q) => q.questionText !== '' && q.answers.length === 4 && q.answers.filter((a) => a.isCorrect).length === 1);

  return shuffle(questions).slice(0, Math.max(1, count));
}

/**
 * Read the machine-readable `error` field out of an Edge Function
 * failure. supabase-js surfaces non-2xx as FunctionsHttpError whose
 * context is the raw Response (see node_modules/@supabase/functions-js
 * FunctionsClient: `throw new FunctionsHttpError(response)`), so the
 * JSON body is still readable here. Returns null when unreadable.
 */
async function readFunctionErrorBody(error: unknown): Promise<string | null> {
  const context = (error as { context?: unknown } | null)?.context;
  if (context && typeof (context as Response).json === 'function') {
    try {
      const body = (await (context as Response).json()) as { error?: unknown };
      return typeof body?.error === 'string' ? body.error : null;
    } catch {
      return null;
    }
  }
  // Some paths surface the status directly on the invoke result.
  const status = (error as { context?: { status?: unknown } } | null)?.context?.status;
  if (status === 404) return 'function_not_found';
  return null;
}

function httpStatusOf(error: unknown): number | null {
  const status = (error as { context?: { status?: unknown } } | null)?.context?.status;
  return typeof status === 'number' ? status : null;
}

/** Map a functions.invoke failure to a typed GameServiceError. */
async function mapInvokeError(error: unknown, fnName: string): Promise<GameServiceError> {
  const name = (error as { name?: string } | null)?.name ?? '';
  const message = error instanceof Error ? error.message : 'Could not reach the scoring service.';

  // The function does not exist on the project yet (not deployed).
  if (httpStatusOf(error) === 404 || /not found/i.test(message)) {
    return new GameServiceError(
      'not_deployed',
      `The ${fnName} service has not been deployed yet, so this cannot be saved on the server right now.`,
    );
  }
  if (name === 'FunctionsFetchError' || /failed to send|failed to fetch|network request failed/i.test(message)) {
    return new GameServiceError(
      'network',
      'Could not reach the scoring service — check your connection and try again.',
    );
  }

  const code = await readFunctionErrorBody(error);
  if (code === 'function_not_found' || code === 'mode_not_available') {
    return new GameServiceError(
      code === 'mode_not_available' ? 'not_available' : 'not_deployed',
      code === 'mode_not_available'
        ? 'This game mode is not playable yet.'
        : `The ${fnName} service has not been deployed yet, so this cannot be saved on the server right now.`,
    );
  }
  if (code === 'duplicate_submission') {
    return new GameServiceError('duplicate', 'This question was already answered in this session.');
  }
  if (code === 'time_expired') {
    return new GameServiceError('time_expired', 'The time limit for this question had already expired.');
  }
  if (code === 'session_not_found' || code === 'session_not_active') {
    return new GameServiceError('session', 'This game session is no longer active. Start a new round.');
  }
  if (code === 'unauthorized') {
    return new GameServiceError('not_signed_in', 'Your session expired. Sign in again to keep playing.');
  }
  if (httpStatusOf(error) === 401) {
    return new GameServiceError('not_signed_in', 'Your session expired. Sign in again to keep playing.');
  }
  return new GameServiceError('unknown', message || 'The scoring service returned an error.');
}

/**
 * Start one server session for a single question. Must be called when
 * the question is shown (the server measures the time limit from the
 * session's started_at). Returns the session id.
 */
export async function startSession(
  mode: string,
  opts: { categoryId?: string | null; difficulty?: string | null } = {},
): Promise<string> {
  const client = getSupabase();
  if (!client) throw new GameServiceError('unknown', 'Backend is not configured.');
  const { data: session } = await client.auth.getSession();
  if (!session) throw new GameServiceError('not_signed_in', 'Sign in to play — server scoring needs your account.');

  const { data, error } = await client.functions.invoke('start-session', {
    body: { game_mode: mode, category_id: opts.categoryId ?? null, difficulty: opts.difficulty ?? null },
  });
  if (error) throw await mapInvokeError(error, 'start-session');
  const sessionId = typeof data?.session_id === 'string' ? data.session_id : '';
  if (!sessionId) throw new GameServiceError('unknown', 'The scoring service did not return a session.');
  return sessionId;
}

/**
 * Submit one answer for server scoring. Sends only ids + the answer
 * timestamp — never a client-computed score. Returns the server's
 * verdict (correct, points, time bonus, coins).
 */
export async function submitAnswer(
  sessionId: string,
  questionId: string,
  answerId: string,
): Promise<SubmitResult> {
  const client = getSupabase();
  if (!client) throw new GameServiceError('unknown', 'Backend is not configured.');
  const { data: session } = await client.auth.getSession();
  if (!session) throw new GameServiceError('not_signed_in', 'Sign in to play — server scoring needs your account.');

  const { data, error } = await client.functions.invoke('submit-answer', {
    body: {
      session_id: sessionId,
      question_id: questionId,
      answer_id: answerId,
      answered_at_ms: Date.now(),
    },
  });
  if (error) throw await mapInvokeError(error, 'submit-answer');
  if (!data || typeof data.correct !== 'boolean') {
    throw new GameServiceError('unknown', 'The scoring service returned an unexpected response.');
  }
  return {
    correct: Boolean(data.correct),
    points: Number(data.points ?? 0),
    timeBonus: Number(data.time_bonus ?? 0),
    streakBonus: Number(data.streak_bonus ?? 0),
    xpEarned: Number(data.xp_earned ?? 0),
    totalScore: Number(data.total_score ?? 0),
    coinsEarned: Number(data.coins_earned ?? 0),
    correctCount: Number(data.correct_count ?? 0),
    totalCount: Number(data.total_count ?? 0),
  };
}
