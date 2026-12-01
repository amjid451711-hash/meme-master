import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { ErrorState, GameButton, LoadingSkeleton, MemeImage, ScorePop, SoundPlayer, TimerRing } from '../../src/components';
import { getQuestionImage } from '../../src/data/memeImages';
import { getAnswerSoundPhoto, getQuestionSound } from '../../src/data/memeSounds';
import { getMode } from '../../src/data/modes';
import { useAuth } from '../../src/services/auth';
import {
  ROUND_SIZE,
  fetchRoundQuestions,
  startSession,
  submitAnswer,
  GameServiceError,
  type LiveQuestion,
  type SubmitResult,
} from '../../src/services/game';
import { enqueueAnswer, flushOutbox, type FlushSummary } from '../../src/services/outbox';
import { useTheme } from '../../src/theme';

/**
 * Shared game shell (Stage 1, Step 5) — LIVE rounds.
 *
 * A round is up to ROUND_SIZE (10) questions drawn shuffled from the
 * mode's live questions (active + approved only). After the 2026-12-01
 * dedupe the four format modes hold 5 questions each, so their rounds
 * are 5 questions; complete-the-caption holds 15, so its rounds are 10.
 * The sound mode (2026-12-01) holds 5 questions, so its rounds are 5.
 * Every question is scored
 * SERVER-side through the designed Edge Function path (see
 * src/services/game.ts): one `start-session` per question when the
 * question is shown, then `submit-answer` on tap. The server returns
 * correct/points/time-bonus/coins; the app only displays what the
 * server says. Timed-out and skipped questions earn 0 and are never
 * sent to the server. Until the Edge Functions are deployed, starting
 * a question fails with a clear "not deployed yet" message — nothing
 * is scored locally and no fake score is ever shown as real.
 *
 * Hints are FREE in Stage 1 (one wrong option removed, once per
 * question). Charging coins would need a server hint endpoint, which
 * does not exist yet; spending local coins would desync from the
 * server ledger, so no coin cost is shown or charged.
 *
 * Offline outbox (src/services/outbox.ts): if the connection drops
 * after a question starts, the tapped answer is saved on the phone
 * and shown as "pending" (never scored locally). It syncs when the
 * next session starts and again on the result screen; a synced
 * answer scores once, and one whose 30-second window expired scores
 * 0. A round cannot START offline — start-session needs the server,
 * so that case shows an honest offline error instead of a fake round.
 *
 * Pictures (2026-11-30): every question now shows an original cartoon
 * picture of the meme it is about (see src/data/memeImages.ts — 35
 * pictures, one per meme format and one per caption scene). Sound mode
 * (2026-12-01): guess-the-meme-sound plays a real meme sound instead
 * (see src/data/memeSounds.ts — 5 sounds + photos) and its 3 answer
 * options show the meme's photo next to its name. Real video playback
 * is not in this build.
 */

type Phase = 'instructions' | 'loading' | 'playing' | 'feedback' | 'result';
type SessionState = 'idle' | 'starting' | 'ready' | 'failed';
type OutcomeStatus = 'correct' | 'wrong' | 'timeout' | 'skipped' | 'pending';

interface QuestionOutcome {
  questionId: string;
  status: OutcomeStatus;
  points: number;
  coins: number;
  xp: number;
}

interface Feedback {
  result: SubmitResult | null;
  timedOut: boolean;
  skipped: boolean;
  /** The answer is saved in the outbox and not yet scored by the server. */
  pending: boolean;
}

interface Totals {
  points: number;
  correct: number;
  coins: number;
  xp: number;
  answered: number;
  timedOut: number;
  skipped: number;
}

const initialTotals: Totals = { points: 0, correct: 0, coins: 0, xp: 0, answered: 0, timedOut: 0, skipped: 0 };

/** Per-mode clue note shown on the instructions sheet. */
const CLUE_NOTES: Record<string, string> = {
  'hidden-meme': 'Only a small cropped detail is described — name the meme from that detail.',
  'emoji-meme': 'Decode the emoji sequence in the question.',
  'true-or-false': 'Read the statement and pick the right verdict from the four options.',
  'guess-the-meme-sound': 'Tap Play to hear the meme sound — then pick the meme it belongs to from the 3 options.',
};

export default function GameScreen() {
  const { mode: modeId } = useLocalSearchParams<{ mode: string }>();
  const mode = getMode(modeId ?? '');
  const { theme } = useTheme();
  const router = useRouter();
  const { user, profile, backendConfigured, refreshProfile } = useAuth();

  const [phase, setPhase] = useState<Phase>('instructions');
  const [questions, setQuestions] = useState<LiveQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionState, setSessionState] = useState<SessionState>('idle');
  const [sessionError, setSessionError] = useState<GameServiceError | null>(null);

  const [secondsLeft, setSecondsLeft] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<GameServiceError | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const [eliminated, setEliminated] = useState<string[]>([]);
  const [hintUsed, setHintUsed] = useState(false);

  const [outcomes, setOutcomes] = useState<QuestionOutcome[]>([]);
  const [totals, setTotals] = useState<Totals>(initialTotals);
  const [syncing, setSyncing] = useState(false);
  const [syncNote, setSyncNote] = useState<string | null>(null);
  /** Guards the one auto-flush per result screen (see the result effect). */
  const resultSyncedRef = useRef(false);

  const current = questions[index];
  const isLast = index >= questions.length - 1;

  const recordOutcome = useCallback((outcome: QuestionOutcome) => {
    setOutcomes((prev) => [...prev, outcome]);
    setTotals((prev) => ({
      points: prev.points + outcome.points,
      correct: prev.correct + (outcome.status === 'correct' ? 1 : 0),
      coins: prev.coins + outcome.coins,
      xp: prev.xp + outcome.xp,
      answered: prev.answered + (outcome.status === 'correct' || outcome.status === 'wrong' ? 1 : 0),
      timedOut: prev.timedOut + (outcome.status === 'timeout' ? 1 : 0),
      skipped: prev.skipped + (outcome.status === 'skipped' ? 1 : 0),
    }));
  }, []);

  const recomputeTotals = useCallback((list: QuestionOutcome[]): Totals => {
    return {
      points: list.reduce((s, o) => s + o.points, 0),
      correct: list.filter((o) => o.status === 'correct').length,
      coins: list.reduce((s, o) => s + o.coins, 0),
      xp: list.reduce((s, o) => s + o.xp, 0),
      answered: list.filter((o) => o.status === 'correct' || o.status === 'wrong').length,
      timedOut: list.filter((o) => o.status === 'timeout').length,
      skipped: list.filter((o) => o.status === 'skipped').length,
    };
  }, []);

  /**
   * Apply flushed outbox results to this round: a pending answer the
   * server accepted becomes correct/wrong with its server points; one
   * whose window expired becomes a timeout (0 points); a duplicate
   * with a recovered verdict is applied the same way, and one without
   * a recoverable verdict stays pending with a note (the server
   * already counted it — the round total just cannot show the split).
   */
  const applyFlushResults = useCallback(
    (summary: FlushSummary) => {
      if (summary.results.length === 0) return;
      const next = [...outcomes];
      let changed = false;
      for (const r of summary.results) {
        const i = next.findIndex((o) => o.questionId === r.entry.questionId && o.status === 'pending');
        if (i < 0) continue;
        if ((r.outcome === 'submitted' || r.outcome === 'duplicate') && r.result) {
          next[i] = {
            questionId: r.entry.questionId,
            status: r.result.correct ? 'correct' : 'wrong',
            points: r.result.points,
            coins: r.result.coinsEarned,
            xp: r.result.xpEarned,
          };
          changed = true;
        } else if (r.outcome === 'expired') {
          next[i] = { questionId: r.entry.questionId, status: 'timeout', points: 0, coins: 0, xp: 0 };
          changed = true;
        }
        // 'duplicate' without a recovered verdict: leave pending.
      }
      if (changed) {
        setOutcomes(next);
        setTotals(recomputeTotals(next));
      }
      if (!summary.fullyFlushed) {
        setSyncNote(
          summary.stoppedByNetwork
            ? 'Still offline — pending answers will sync when your connection returns.'
            : 'Some answers could not be synced yet — try again from the result screen.',
        );
      } else {
        setSyncNote(null);
      }
    },
    [outcomes, recomputeTotals],
  );

  /** Flush the outbox in the background; safe to call any time. */
  const syncOutbox = useCallback(async () => {
    setSyncing(true);
    try {
      const summary = await flushOutbox();
      applyFlushResults(summary);
    } finally {
      setSyncing(false);
    }
  }, [applyFlushResults]);

  /** Start one server session for the question, then start its timer. */
  const beginQuestion = useCallback(
    async (qs: LiveQuestion[], qi: number) => {
      const q = qs[qi];
      if (!q) return;
      setIndex(qi);
      setSelectedId(null);
      setSubmitting(false);
      setSubmitError(null);
      setFeedback(null);
      setEliminated([]);
      setHintUsed(false);
      setSessionId(null);
      setSessionError(null);
      setSessionState('starting');
      setSecondsLeft(q.timeLimitSec);
      setPhase('playing');
      try {
        const id = await startSession(modeId ?? '', {
          categoryId: q.categoryId,
          difficulty: q.difficulty,
        });
        setSessionId(id);
        setSessionState('ready');
        // A session starting proves the network is back — flush any
        // answers the outbox saved during a drop, in the background.
        void syncOutbox();
      } catch (e) {
        setSessionError(
          e instanceof GameServiceError ? e : new GameServiceError('unknown', 'Could not start the question.'),
        );
        setSessionState('failed');
      }
    },
    [modeId, syncOutbox],
  );

  const startRound = useCallback(async () => {
    setPhase('loading');
    setLoadError(null);
    setOutcomes([]);
    setTotals(initialTotals);
    setSyncNote(null);
    resultSyncedRef.current = false;
    try {
      const round = await fetchRoundQuestions(modeId ?? '', ROUND_SIZE);
      if (round.length === 0) {
        setLoadError('No live questions for this mode yet. Check back later — new questions arrive with content updates.');
        return;
      }
      setQuestions(round);
      await beginQuestion(round, 0);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load the questions.');
    }
  }, [modeId, beginQuestion]);

  const timeoutQuestion = useCallback(() => {
    if (phase !== 'playing') return;
    const q = questions[index];
    if (!q) return;
    recordOutcome({ questionId: q.id, status: 'timeout', points: 0, coins: 0, xp: 0 });
    setFeedback({ result: null, timedOut: true, skipped: false, pending: false });
    setPhase('feedback');
  }, [phase, index, questions, recordOutcome]);

  // Per-question countdown. Runs only while a server session is ready,
  // so the server-measured time limit is fair. setState happens only
  // inside the timeout callback, never synchronously in this effect.
  useEffect(() => {
    if (phase !== 'playing' || sessionState !== 'ready' || secondsLeft <= 0) return;
    const timer = setTimeout(() => {
      const next = secondsLeft - 1;
      setSecondsLeft(next);
      if (next === 0) timeoutQuestion();
    }, 1000);
    return () => clearTimeout(timer);
  }, [phase, secondsLeft, sessionState, timeoutQuestion]);

  const submitSelected = useCallback(
    async (answerId: string) => {
      if (phase !== 'playing' || sessionState !== 'ready' || submitting || !sessionId) return;
      const q = questions[index];
      if (!q) return;
      setSubmitting(true);
      setSubmitError(null);
      try {
        const result = await submitAnswer(sessionId, q.id, answerId);
        recordOutcome({
          questionId: q.id,
          status: result.correct ? 'correct' : 'wrong',
          points: result.points,
          coins: result.coinsEarned,
          xp: result.xpEarned,
        });
        setFeedback({ result, timedOut: false, skipped: false, pending: false });
        setPhase('feedback');
      } catch (e) {
        const err = e instanceof GameServiceError ? e : new GameServiceError('unknown', 'Could not submit the answer.');
        if (err.kind === 'network' && user?.id) {
          // Connection dropped mid-round: save the answer on the phone
          // instead of losing it. It scores only when the server
          // confirms it (sync runs when the next session starts, and
          // again on the result screen) — never locally.
          await enqueueAnswer({
            sessionId,
            questionId: q.id,
            answerId,
            userId: user.id,
            mode: modeId ?? '',
            queuedAtMs: Date.now(),
          });
          recordOutcome({ questionId: q.id, status: 'pending', points: 0, coins: 0, xp: 0 });
          setFeedback({ result: null, timedOut: false, skipped: false, pending: true });
          setPhase('feedback');
        } else {
          setSubmitError(err);
        }
      } finally {
        setSubmitting(false);
      }
    },
    // Note: the dep is `user`, not `user?.id` — the compiler infers the
    // whole object from the `user?.id` read inside the callback.
    [phase, sessionState, submitting, sessionId, questions, index, recordOutcome, user, modeId],
  );

  const answer = useCallback(
    (answerId: string) => {
      if (selectedId !== null) return;
      setSelectedId(answerId);
      void submitSelected(answerId);
    },
    [selectedId, submitSelected],
  );

  const retrySubmit = useCallback(() => {
    if (selectedId) void submitSelected(selectedId);
  }, [selectedId, submitSelected]);

  const skipQuestion = useCallback(() => {
    const q = questions[index];
    if (!q || phase !== 'playing') return;
    recordOutcome({ questionId: q.id, status: 'skipped', points: 0, coins: 0, xp: 0 });
    setFeedback({ result: null, timedOut: false, skipped: true, pending: false });
    setPhase('feedback');
  }, [phase, index, questions, recordOutcome]);

  // When the round ends, flush the outbox once more so pending answers
  // finalise on the result screen (or stay visibly pending if offline).
  // Runs once per result screen; the state update is deferred past the
  // effect body so it does not cascade renders.
  useEffect(() => {
    if (phase !== 'result') return;
    if (resultSyncedRef.current) return;
    resultSyncedRef.current = true;
    const t = setTimeout(() => {
      void syncOutbox();
    }, 0);
    return () => clearTimeout(t);
  }, [phase, syncOutbox]);

  const useHint = useCallback(() => {
    if (hintUsed || phase !== 'playing' || !current) return;
    const wrong = current.answers.filter(
      (a) => !a.isCorrect && !eliminated.includes(a.id) && a.id !== selectedId,
    );
    if (wrong.length === 0) return;
    const pick = wrong[Math.floor(Math.random() * wrong.length)];
    if (!pick) return;
    setEliminated((prev) => [...prev, pick.id]);
    setHintUsed(true);
  }, [hintUsed, phase, current, eliminated, selectedId]);

  const next = useCallback(() => {
    if (index + 1 < questions.length) {
      void beginQuestion(questions, index + 1);
    } else {
      // Round over: refresh the profile so Home/Profile show the new
      // server coins/XP. The totals shown here are server sums already.
      void refreshProfile();
      setPhase('result');
    }
  }, [index, questions, beginQuestion, refreshProfile]);

  const replay = useCallback(() => {
    setIndex(0);
    setFeedback(null);
    void startRound();
  }, [startRound]);

  const shareResult = useCallback(async () => {
    if (!mode) return;
    try {
      await Share.share({
        message: `I scored ${totals.points} points (${totals.correct}/${questions.length} correct) playing ${mode.title} on MEME MASTER! Guess It. Laugh. Challenge Everyone.`,
      });
    } catch {
      Alert.alert('Share failed', 'The share sheet could not be opened. Please try again.');
    }
  }, [mode, totals, questions.length]);

  const backToPlay = useCallback(() => router.replace('/(tabs)/play'), [router]);

  // ---- Gates (rendered after all hooks) -----------------------------------

  if (!mode) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <ErrorState
          title="Unknown game mode"
          message={`There is no mode called “${modeId ?? ''}”.`}
          onRetry={backToPlay}
        />
      </View>
    );
  }

  if (!mode.enabled) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <Text style={styles.emoji}>{mode.emoji}</Text>
        <Text style={[styles.title, { color: theme.colors.text }]}>{mode.title}</Text>
        <Text style={[styles.body, { color: theme.colors.muted }]}>
          {mode.title} is coming in Stage {mode.stage}. It is not playable yet.
        </Text>
        <GameButton label="Back to Play" onPress={backToPlay} />
      </View>
    );
  }

  if (!backendConfigured) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <ErrorState
          title="Backend not configured"
          message="The live backend is not configured, so real questions cannot be loaded. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env."
          onRetry={backToPlay}
        />
      </View>
    );
  }

  if (!user) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <Text style={styles.emoji}>{mode.emoji}</Text>
        <Text style={[styles.title, { color: theme.colors.text }]}>Sign in to play</Text>
        <Text style={[styles.body, { color: theme.colors.muted }]}>
          Scores and coins are saved on the server, so {mode.title} needs your account.
        </Text>
        <GameButton label="Go to Sign In" onPress={() => router.replace('/auth')} />
        <GameButton label="Back to Play" onPress={backToPlay} variant="secondary" />
      </View>
    );
  }

  // ---- Instructions ---------------------------------------------------------

  if (phase === 'instructions') {
    const clueNote = CLUE_NOTES[mode.id];
    return (
      <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]} contentContainerStyle={styles.content}>
        <Text style={styles.emoji}>{mode.emoji}</Text>
        <Text style={[styles.title, { color: theme.colors.text }]}>{mode.title}</Text>
        <Text style={[styles.body, { color: theme.colors.muted }]}>{mode.tagline}</Text>
        <View style={[styles.sheet, { backgroundColor: theme.colors.surface }]}>
          <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>How to play</Text>
          <Text style={[styles.sheetBody, { color: theme.colors.muted }]}>
            • Each round draws live questions from this mode.{'\n'}
            {mode.id === 'guess-the-meme-sound'
              ? '• Every question plays a meme sound — tap Play to hear it, then pick the meme from the 3 options.'
              : '• Every question shows a picture of the meme it is about.'}
            {'\n'}• Each question has its own timer — shown on
            the screen.{'\n'}• Scoring is done on the server: base points by difficulty (easy 100, medium 200, hard 300,
            expert 500) + time bonus up to 50% of base for fast answers + streak bonus for consecutive correct
            answers.{'\n'}• A correct answer earns coins by difficulty (easy 5, medium 10, hard 15, expert 25) and 1 XP
            per 10 points on your profile.{'\n'}• Stuck? A hint removes one wrong option — free in Stage 1.{'\n'}• Answer before the timer
            runs out: a timed-out question scores 0.
          </Text>
          {clueNote ? <Text style={[styles.clueNote, { color: theme.colors.muted }]}>{clueNote}</Text> : null}
          {profile ? (
            <Text style={[styles.sheetBody, { color: theme.colors.muted }]}>
              Playing as {profile.displayName ?? profile.username ?? 'you'} · {profile.coins} coins
            </Text>
          ) : null}
        </View>
        <GameButton label="Start Game" onPress={() => void startRound()} />
        <Pressable onPress={() => void startRound()}>
          <Text style={[styles.howLink, { color: theme.colors.primary }]}>Skip instructions</Text>
        </Pressable>
      </ScrollView>
    );
  }

  // ---- Loading ---------------------------------------------------------------

  if (phase === 'loading') {
    if (loadError) {
      return (
        <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
          <ErrorState title="Could not load questions" message={loadError} onRetry={() => void startRound()} />
          <View style={styles.spacer} />
          <GameButton label="Back to Play" onPress={backToPlay} variant="secondary" />
        </View>
      );
    }
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={styles.content}>
          <Text style={[styles.title, { color: theme.colors.text }]}>Loading questions…</Text>
          <LoadingSkeleton lines={5} />
        </View>
      </View>
    );
  }

  // ---- Result -----------------------------------------------------------------

  if (phase === 'result') {
    const pendingCount = outcomes.filter((o) => o.status === 'pending').length;
    return (
      <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]} contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: theme.colors.text }]}>Round complete!</Text>
        <ScorePop points={totals.points} />
        <Text style={[styles.body, { color: theme.colors.muted }]}>
          {totals.correct} of {questions.length} correct · {totals.answered} answered on the server
        </Text>
        <Text style={[styles.body, { color: theme.colors.text }]}>
          Coins earned: +{totals.coins} · XP: +{totals.xp} (added to your profile by the server)
        </Text>
        {pendingCount > 0 ? (
          <Text style={[styles.body, { color: theme.colors.muted }]}>
            {syncing
              ? `Syncing ${pendingCount} pending answer${pendingCount > 1 ? 's' : ''}…`
              : `${pendingCount} answer${pendingCount > 1 ? 's are' : ' is'} still pending — saved on this phone, not scored yet. They sync when your connection returns; a synced answer scores once, never twice.`}
          </Text>
        ) : null}
        {syncNote ? (
          <Text style={[styles.body, { color: theme.colors.muted }]}>{syncNote}</Text>
        ) : null}
        {pendingCount > 0 && !syncing ? (
          <GameButton label="Sync pending answers now" onPress={() => void syncOutbox()} variant="secondary" />
        ) : null}
        {totals.timedOut > 0 || totals.skipped > 0 ? (
          <Text style={[styles.body, { color: theme.colors.muted }]}>
            {totals.timedOut > 0 ? `${totals.timedOut} timed out (0 points). ` : ''}
            {totals.skipped > 0 ? `${totals.skipped} skipped (not sent to the server).` : ''}
          </Text>
        ) : null}
        <View style={[styles.sheet, { backgroundColor: theme.colors.surface }]}>
          <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>Round breakdown</Text>
          {outcomes.map((o, i) => (
            <Text key={o.questionId} style={[styles.sheetBody, { color: theme.colors.muted }]}>
              {i + 1}. {o.status === 'correct' ? '✅ Correct' : o.status === 'wrong' ? '❌ Wrong' : o.status === 'timeout' ? '⏱ Timed out' : o.status === 'pending' ? '⏳ Pending — not scored yet' : '⏭ Skipped'}
              {o.points > 0 ? ` · +${o.points} pts` : ''}
              {o.coins > 0 ? ` · +${o.coins} coins` : ''}
            </Text>
          ))}
        </View>
        <View style={styles.resultActions}>
          <GameButton label="Replay" onPress={replay} />
          <GameButton label="Share Result" onPress={() => void shareResult()} variant="secondary" />
          <GameButton label="Back to Play" onPress={backToPlay} variant="secondary" />
        </View>
      </ScrollView>
    );
  }

  // ---- Playing / feedback ------------------------------------------------------

  if (!current) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <ErrorState title="No question loaded" message="The round could not be started." onRetry={backToPlay} />
      </View>
    );
  }

  const visibleAnswers = current.answers.filter((a) => !eliminated.includes(a.id));
  const correctAnswer = current.answers.find((a) => a.isCorrect);
  const imageSource = getQuestionImage(current);
  const isSoundMode = mode.id === 'guess-the-meme-sound';
  const soundSource = isSoundMode ? getQuestionSound(current) : null;
  const showFeedback = phase === 'feedback' && feedback !== null;

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]} contentContainerStyle={styles.content}>
      <View style={styles.topRow}>
        <TimerRing secondsLeft={secondsLeft} totalSeconds={current.timeLimitSec} />
        <View style={styles.topText}>
          <Text style={[styles.title, { color: theme.colors.text }]}>{mode.title}</Text>
          <Text style={[styles.body, { color: theme.colors.muted }]}>
            Question {index + 1} of {questions.length} · {current.difficulty} · Round score: {totals.points} · Coins +{totals.coins}
          </Text>
        </View>
      </View>

      {isSoundMode && sessionState === 'ready' && soundSource ? (
        <SoundPlayer key={current.id} source={soundSource} />
      ) : !isSoundMode && imageSource ? (
        <MemeImage key={current.id} source={imageSource} />
      ) : null}

      <Text style={[styles.question, { color: theme.colors.text }]}>{current.questionText}</Text>

      {sessionState === 'starting' ? (
        <View style={styles.content}>
          <LoadingSkeleton lines={4} />
          <Text style={[styles.body, { color: theme.colors.muted }]}>Starting the question on the server…</Text>
        </View>
      ) : null}

      {sessionState === 'failed' && sessionError ? (
        <View style={[styles.sheet, { backgroundColor: theme.colors.surface }]}>
          <ErrorState
            title={sessionError.kind === 'network' ? "You're offline" : 'Scoring is not available'}
            message={
              sessionError.kind === 'network'
                ? 'The server could not be reached, so this question cannot start yet. Check your connection and retry — a round cannot start offline.'
                : sessionError.message
            }
            onRetry={() => void beginQuestion(questions, index)}
          />
          <View style={styles.spacer} />
          <GameButton label="Back to Play" onPress={backToPlay} variant="secondary" />
        </View>
      ) : null}

      {sessionState !== 'failed' && sessionState !== 'starting'
        ? visibleAnswers.map((option) => {
            const isSelected = selectedId === option.id;
            const isCorrect = option.isCorrect;
            const reveal = showFeedback || selectedId !== null;
            const optionPhoto = isSoundMode ? getAnswerSoundPhoto(option.text) : null;
            const bg = !reveal
              ? theme.colors.surface
              : isCorrect
                ? theme.colors.success
                : isSelected
                  ? theme.colors.danger
                  : theme.colors.surface;
            return (
              <Pressable
                key={option.id}
                onPress={() => answer(option.id)}
                disabled={selectedId !== null || submitting || phase !== 'playing'}
                style={[
                  styles.option,
                  { backgroundColor: bg, borderColor: theme.colors.border },
                  optionPhoto ? styles.optionWithPhoto : null,
                ]}>
                {optionPhoto ? <Image source={optionPhoto} style={styles.optionImage} /> : null}
                <Text
                  style={[
                    styles.optionText,
                    { color: reveal && (isCorrect || isSelected) ? '#FFFFFF' : theme.colors.text },
                  ]}>
                  {option.text}
                </Text>
              </Pressable>
            );
          })
        : null}

      {phase === 'playing' && sessionState === 'ready' ? (
        <View style={styles.hintRow}>
          <GameButton
            label={hintUsed ? '💡 Hint used' : '💡 Hint — free in Stage 1'}
            onPress={useHint}
            variant="secondary"
            disabled={hintUsed || selectedId !== null}
          />
        </View>
      ) : null}

      {submitError && phase === 'playing' ? (
        <View style={[styles.sheet, { backgroundColor: theme.colors.surface }]}>
          <ErrorState title="Answer not saved" message={submitError.message} onRetry={retrySubmit} />
          <View style={styles.spacer} />
          <GameButton label="Skip this question" onPress={skipQuestion} variant="secondary" />
        </View>
      ) : null}

      {showFeedback && feedback ? (
        <View style={[styles.sheet, { backgroundColor: theme.colors.surface }]}>
          <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>
            {feedback.timedOut
              ? "Time's up!"
              : feedback.skipped
                ? 'Skipped — not scored'
                : feedback.pending
                  ? 'Saved — waiting for connection ⏳'
                  : feedback.result?.correct
                    ? 'Correct! 🎉'
                    : 'Not quite 😅'}
          </Text>
          {feedback.result && feedback.result.points > 0 ? <ScorePop points={feedback.result.points} /> : null}
          <Text style={[styles.sheetBody, { color: theme.colors.muted }]}>
            {feedback.timedOut
              ? 'The timer ran out before you answered — 0 points for this question.'
              : feedback.skipped
                ? 'This question was not sent to the server — 0 points.'
                : feedback.pending
                  ? 'Your connection dropped, so this answer is saved on your phone and not scored yet. It syncs when you are back online and scores once — never twice. If its 30-second window has passed by then, it scores 0 like any late answer.'
                  : feedback.result?.correct
                    ? `Nice one — the server scored +${feedback.result.points} points` +
                      (feedback.result.timeBonus > 0 ? ` (including +${feedback.result.timeBonus} time bonus)` : '') +
                      ` and +${feedback.result.coinsEarned} coins.`
                    : 'That was not the right answer — 0 points for this question.'}
          </Text>
          {correctAnswer ? (
            <Text style={[styles.sheetBody, { color: theme.colors.text }]}>
              Correct answer: “{correctAnswer.text}”
            </Text>
          ) : null}
          {current.explanation ? (
            <Text style={[styles.sheetBody, { color: theme.colors.muted }]}>{current.explanation}</Text>
          ) : null}
          <View style={styles.spacer} />
          <GameButton label={isLast ? 'See Results' : 'Next Question'} onPress={next} />
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { fontSize: 15, lineHeight: 22, textAlign: 'center' },
  center: { alignItems: 'center', flex: 1, gap: 14, justifyContent: 'center', padding: 16 },
  clueNote: { fontSize: 13, fontStyle: 'italic', lineHeight: 19, marginTop: 8 },
  container: { flex: 1 },
  content: { alignItems: 'stretch', gap: 14, padding: 16 },
  emoji: { fontSize: 56, textAlign: 'center' },
  hintRow: { alignItems: 'flex-start', marginTop: 4 },
  howLink: { fontSize: 15, fontWeight: '700', marginTop: 12, textAlign: 'center' },
  option: { borderRadius: 14, borderWidth: 1, padding: 16 },
  optionImage: { borderRadius: 10, height: 56, width: 56 },
  optionText: { fontSize: 16, fontWeight: '700' },
  optionWithPhoto: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  question: { fontSize: 19, fontWeight: '800', lineHeight: 26 },
  resultActions: { gap: 10, marginTop: 8 },
  sheet: { borderRadius: 16, gap: 8, padding: 16 },
  sheetBody: { fontSize: 14, lineHeight: 22, marginTop: 8 },
  sheetTitle: { fontSize: 16, fontWeight: '800' },
  spacer: { height: 8 },
  title: { fontSize: 24, fontWeight: '900', textAlign: 'center' },
  topRow: { alignItems: 'center', flexDirection: 'row', gap: 16 },
  topText: { flex: 1, gap: 4 },
});
