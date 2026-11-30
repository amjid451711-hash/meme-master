import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EmptyState, ErrorState, GameButton, LoadingSkeleton } from '../../src/components';
import { MODES, type GameMode, type ModeCategory, type ModeDifficulty } from '../../src/data/modes';
import { useCatalog, type LiveGameMode } from '../../src/services/catalog';
import { useTheme } from '../../src/theme';

const CATEGORIES: ('All' | ModeCategory)[] = ['All', 'Guess', 'Speed', 'Social', 'Create', 'Challenge'];
const DIFFICULTIES: ('All' | ModeDifficulty)[] = ['All', 'Easy', 'Medium', 'Hard', 'Expert'];

interface DisplayMode {
  id: string;
  title: string;
  tagline: string;
  category: ModeCategory;
  difficulty: ModeDifficulty;
  stage: 1 | 2 | 3;
  /** Playable now: live DB status 'active' (authoritative when online). */
  enabled: boolean;
  emoji: string;
  /** Live (active + approved) questions for this mode, 0 when unknown. */
  questionCount: number;
}

/**
 * Play hub (Stage 1, Step 4) — mode cards from the LIVE game_modes
 * table, merged with the local display metadata (category, difficulty,
 * stage, emoji) in src/data/modes.ts, which also sets the display
 * order. Enabled = live status 'active'. Question counts are real
 * counts from the live questions table — never invented. Modes that
 * are not active yet show a disabled "Coming Soon — Stage X" button,
 * never a dead button. When the backend is not configured the local
 * list is shown with an honest note; when the live fetch fails an
 * error state with retry is shown instead of stale data.
 */
export default function PlayHubScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const { data, loading, error, refresh } = useCatalog(null);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [difficulty, setDifficulty] = useState<(typeof DIFFICULTIES)[number]>('All');

  const displayModes: DisplayMode[] = useMemo(() => {
    const liveBySlug = new Map<string, LiveGameMode>((data?.modes ?? []).map((m) => [m.slug, m]));
    // Only trust the live rows when the backend is actually configured;
    // with no backend the empty catalog must not disable every mode.
    const live = data !== null && data.backendConfigured;
    return MODES.map((m: GameMode) => {
      const row = liveBySlug.get(m.id);
      return {
        id: m.id,
        title: row?.name ?? m.title,
        tagline: row?.description ?? m.tagline,
        category: m.category,
        difficulty: m.difficulty,
        stage: m.stage,
        // Live DB wins when we have it; local list is the offline fallback.
        enabled: live ? row?.status === 'active' : m.enabled,
        emoji: row?.icon ?? m.emoji,
        questionCount: data?.questionsByMode[m.id] ?? 0,
      };
    });
  }, [data]);

  const filtered = useMemo(
    () =>
      displayModes.filter(
        (m) =>
          (category === 'All' || m.category === category) && (difficulty === 'All' || m.difficulty === difficulty),
      ),
    [displayModes, category, difficulty],
  );

  const readyCount = displayModes.filter((m) => m.enabled).length;
  const subtitle =
    data && data.backendConfigured
      ? `${displayModes.length} modes · ${readyCount} ready now · ${data.totalQuestions} live questions`
      : '20 modes. 10 ready in Stage 1 — the rest are coming soon.';

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}>
      <Text style={[styles.title, { color: theme.colors.text }]}>Play</Text>
      <Text style={[styles.subtitle, { color: theme.colors.muted }]}>{subtitle}</Text>

      {data && !data.backendConfigured ? (
        <View style={[styles.note, { backgroundColor: theme.colors.surface }]}>
          <Text style={[styles.noteText, { color: theme.colors.muted }]}>
            Backend not configured — showing the built-in mode list. Set EXPO_PUBLIC_SUPABASE_URL and
            EXPO_PUBLIC_SUPABASE_ANON_KEY in .env to load live modes and question counts.
          </Text>
        </View>
      ) : null}

      {loading && !data ? <LoadingSkeleton lines={4} /> : null}

      {error ? <ErrorState title="Could not load game modes" message={error} onRetry={refresh} /> : null}

      {!loading && !error ? (
        <>
          <Text style={[styles.chipLabel, { color: theme.colors.text }]}>Category</Text>
          <View style={styles.chips}>
            {CATEGORIES.map((c) => (
              <Pressable
                key={c}
                onPress={() => setCategory(c)}
                accessibilityRole="button"
                accessibilityState={{ selected: category === c }}
                accessibilityLabel={`Filter by category ${c}`}
                style={[
                  styles.chip,
                  { backgroundColor: category === c ? theme.colors.primary : theme.colors.surface, borderColor: theme.colors.border },
                ]}>
                <Text style={[styles.chipText, { color: category === c ? '#FFFFFF' : theme.colors.text }]}>{c}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.chipLabel, { color: theme.colors.text }]}>Difficulty</Text>
          <View style={styles.chips}>
            {DIFFICULTIES.map((d) => (
              <Pressable
                key={d}
                onPress={() => setDifficulty(d)}
                accessibilityRole="button"
                accessibilityState={{ selected: difficulty === d }}
                accessibilityLabel={`Filter by difficulty ${d}`}
                style={[
                  styles.chip,
                  { backgroundColor: difficulty === d ? theme.colors.accent : theme.colors.surface, borderColor: theme.colors.border },
                ]}>
                <Text style={[styles.chipText, { color: difficulty === d ? '#FFFFFF' : theme.colors.text }]}>{d}</Text>
              </Pressable>
            ))}
          </View>

          {filtered.length === 0 ? (
            <EmptyState title="No modes match" message="Try a different category or difficulty." emoji="🔍" />
          ) : (
            filtered.map((m) => (
              <View key={m.id} style={[styles.card, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
                <Text style={styles.emoji}>{m.emoji}</Text>
                <View style={styles.cardText}>
                  <Text style={[styles.cardTitle, { color: theme.colors.text }]}>{m.title}</Text>
                  <Text style={[styles.cardSub, { color: theme.colors.muted }]}>{m.tagline}</Text>
                  <Text style={[styles.cardMeta, { color: theme.colors.muted }]}>
                    {m.category} · {m.difficulty} ·{' '}
                    {m.questionCount > 0 ? `${m.questionCount} live questions` : 'No live questions loaded'}
                  </Text>
                </View>
                {m.enabled ? (
                  <GameButton label="Play" onPress={() => router.push(`/game/${m.id}`)} />
                ) : (
                  <GameButton label={`Coming Soon — Stage ${m.stage}`} onPress={() => undefined} disabled />
                )}
              </View>
            ))
          )}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', borderRadius: 16, borderWidth: 1, flexDirection: 'row', gap: 12, marginBottom: 10, padding: 14 },
  cardMeta: { fontSize: 12, marginTop: 4 },
  cardSub: { fontSize: 13, marginTop: 2 },
  cardText: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '800' },
  chip: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8 },
  chipLabel: { fontSize: 14, fontWeight: '800', marginTop: 16 },
  chipText: { fontSize: 13, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  emoji: { fontSize: 30 },
  note: { borderRadius: 12, marginTop: 12, padding: 12 },
  noteText: { fontSize: 13, lineHeight: 18 },
  subtitle: { fontSize: 14, marginTop: 4 },
  title: { fontSize: 26, fontWeight: '900' },
});
