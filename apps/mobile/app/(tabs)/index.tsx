import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  Avatar,
  CoinPill,
  EmptyState,
  ErrorState,
  GameButton,
  LoadingSkeleton,
  MemeCard,
  XPBar,
} from '../../src/components';
import { getMode, MODES, type GameMode } from '../../src/data/modes';
import { levelForXp, useAuth } from '../../src/services/auth';
import { useCatalog, type LiveCategory, type LiveGameMode } from '../../src/services/catalog';
import { useGameStore } from '../../src/store/useGameStore';
import { useTheme } from '../../src/theme';

interface DisplayMode {
  id: string;
  title: string;
  tagline: string;
  category: string;
  difficulty: string;
  stage: 1 | 2 | 3;
  enabled: boolean;
  emoji: string;
  questionCount: number;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Home dashboard (Stage 1, Step 4) — reads LIVE data from Supabase:
 * profile/coins/XP/streak from the signed-in user's real profile row,
 * 12 categories + 20 modes + live question counts from the catalog,
 * daily-login rewards for the rewards strip, and the user's latest
 * unfinished game_session for Continue Playing. The DB is authoritative
 * for which modes are playable (status 'active'); the local mode list
 * is the display order + offline fallback.
 *
 * Nothing here is invented: trending is ranked by real question count
 * per category, counts are real counts, and sections with no live data
 * yet (notifications — no notifications table in Stage 1; creators;
 * weekly champions) show honest empty states. Anything not yet
 * functional is labelled Coming Soon, never a dead button.
 */
export default function HomeScreen() {
  const { theme, toggleTheme, mode } = useTheme();
  const local = useGameStore();
  const router = useRouter();
  const auth = useAuth();
  const { profile, user } = auth;
  const { data, loading, error, refresh } = useCatalog(user?.id ?? null);
  const [query, setQuery] = useState('');
  const [showNotifications, setShowNotifications] = useState(false);

  const backendLive = data !== null && data.backendConfigured;

  // Live modes merged with local display metadata (same merge as Play hub).
  const displayModes: DisplayMode[] = useMemo(() => {
    const liveBySlug = new Map<string, LiveGameMode>((data?.modes ?? []).map((m) => [m.slug, m]));
    return MODES.map((m: GameMode) => {
      const row = liveBySlug.get(m.id);
      return {
        id: m.id,
        title: row?.name ?? m.title,
        tagline: row?.description ?? m.tagline,
        category: m.category,
        difficulty: m.difficulty,
        stage: m.stage,
        enabled: backendLive ? row?.status === 'active' : m.enabled,
        emoji: row?.icon ?? m.emoji,
        questionCount: data?.questionsByMode[m.id] ?? 0,
      };
    });
  }, [data, backendLive]);

  const categories: LiveCategory[] = useMemo(() => data?.categories ?? [], [data]);
  const questionsByCategory = useMemo(() => data?.questionsByCategory ?? {}, [data]);
  const questionCountFor = useCallback(
    (categoryId: string): number => questionsByCategory[categoryId] ?? 0,
    [questionsByCategory],
  );

  // Trending = categories ranked by real live question count.
  const trending = useMemo(
    () =>
      [...categories]
        .sort((a, b) => questionCountFor(b.id) - questionCountFor(a.id))
        .slice(0, 6),
    [categories, questionCountFor],
  );

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { modes: [] as DisplayMode[], cats: [] as LiveCategory[] };
    return {
      modes: displayModes.filter((m) => m.title.toLowerCase().includes(q) || m.tagline.toLowerCase().includes(q)),
      cats: categories.filter((c) => c.nameEn.toLowerCase().includes(q) || c.slug.includes(q)),
    };
  }, [query, displayModes, categories]);

  const recommended = displayModes.filter((m) => m.enabled).slice(0, 4);
  const dailyChallenge = displayModes.find((m) => m.id === 'daily-meme-challenge');

  // Profile (live) wins; local store is the guest fallback only.
  const coins = profile?.coins ?? local.coins;
  const xp = profile?.xp ?? local.xp;
  const level = profile ? levelForXp(profile.xp) : local.level;
  const displayName = profile?.displayName ?? profile?.username ?? 'Guest Player';
  const avatarEmoji = profile?.avatarEmoji ?? undefined;

  // Daily reward state: today's reward day + whether it is already claimed.
  const streak = profile?.currentStreak ?? 0;
  const claimedToday = profile?.lastLoginDate === todayIso();
  const rewardDay = Math.min(Math.max(claimedToday ? streak : streak + 1, 1), 7);
  const todayReward = data?.dailyRewards.find((r) => r.dayNumber === rewardDay) ?? null;

  const activeSession = data?.activeSession ?? null;
  const sessionMode = activeSession ? getMode(activeSession.gameMode) : undefined;
  const sessionCategory = activeSession
    ? categories.find((c) => c.id === activeSession.categoryId)
    : undefined;

  const goToPlay = () => router.push('/(tabs)/play');

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}>
      {/* Header */}
      <View style={styles.header}>
        <Avatar name={displayName} size={44} emoji={avatarEmoji} />
        <View style={styles.headerText}>
          <Text style={[styles.greeting, { color: theme.colors.muted }]}>Welcome back</Text>
          <Text style={[styles.name, { color: theme.colors.text }]}>{displayName}</Text>
        </View>
        <Pressable onPress={toggleTheme} accessibilityLabel="Toggle theme" accessibilityRole="button">
          <Text style={styles.bell}>{mode === 'light' ? '🌙' : '☀️'}</Text>
        </Pressable>
        <Pressable
          onPress={() => setShowNotifications((v) => !v)}
          accessibilityLabel="Notifications"
          accessibilityRole="button">
          <Text style={styles.bell}>🔔</Text>
        </Pressable>
        <CoinPill coins={coins} />
      </View>

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search modes and categories…"
        placeholderTextColor={theme.colors.muted}
        style={[styles.search, { backgroundColor: theme.colors.surface, color: theme.colors.text, borderColor: theme.colors.border }]}
      />

      {data && !data.backendConfigured ? (
        <View style={[styles.noteBox, { backgroundColor: theme.colors.surface }]}>
          <Text style={[styles.noteText, { color: theme.colors.muted }]}>
            Backend not configured — showing the built-in mode list. Set EXPO_PUBLIC_SUPABASE_URL and
            EXPO_PUBLIC_SUPABASE_ANON_KEY in .env to load live categories, modes and question counts.
          </Text>
        </View>
      ) : null}

      {error ? <ErrorState title="Could not load the home feed" message={error} onRetry={refresh} /> : null}

      {showNotifications ? (
        <View style={styles.section}>
          {/* No notifications table exists in the Stage 1 schema — honest empty state, Stage 2. */}
          <EmptyState title="No notifications yet" message="The notifications feed arrives in Stage 2." emoji="🔔" />
        </View>
      ) : null}

      {query.trim() ? (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Search results</Text>
          {searchResults.modes.length === 0 && searchResults.cats.length === 0 ? (
            <EmptyState title="Nothing found" message={`Nothing matches “${query.trim()}”. Try another word.`} emoji="🔍" />
          ) : (
            <>
              {searchResults.modes.map((m) => (
                <Pressable
                  key={m.id}
                  onPress={() => (m.enabled ? router.push(`/game/${m.id}`) : goToPlay())}
                  style={[styles.resultRow, { backgroundColor: theme.colors.surface }]}>
                  <Text style={styles.resultEmoji}>{m.emoji}</Text>
                  <View style={styles.resultText}>
                    <Text style={[styles.resultTitle, { color: theme.colors.text }]}>{m.title}</Text>
                    <Text style={[styles.resultSub, { color: theme.colors.muted }]}>{m.tagline}</Text>
                  </View>
                  <Text style={[styles.resultGo, { color: theme.colors.primary }]}>{m.enabled ? 'Play ›' : 'Soon'}</Text>
                </Pressable>
              ))}
              {searchResults.cats.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={goToPlay}
                  style={[styles.resultRow, { backgroundColor: theme.colors.surface }]}>
                  <Text style={styles.resultEmoji}>{c.icon ?? '🗂️'}</Text>
                  <View style={styles.resultText}>
                    <Text style={[styles.resultTitle, { color: theme.colors.text }]}>{c.nameEn}</Text>
                    <Text style={[styles.resultSub, { color: theme.colors.muted }]}>
                      Category · {questionCountFor(c.id)} live questions
                    </Text>
                  </View>
                  <Text style={[styles.resultGo, { color: theme.colors.primary }]}>Browse ›</Text>
                </Pressable>
              ))}
            </>
          )}
        </View>
      ) : null}

      <View style={styles.section}>
        <XPBar level={level} xp={xp} />
      </View>

      {/* Daily Rewards — live state; claiming lives on the Profile tab. */}
      <View style={[styles.rewards, { backgroundColor: theme.colors.surface }]}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Daily Rewards</Text>
        {loading && !data ? (
          <LoadingSkeleton lines={2} />
        ) : !profile ? (
          <Text style={[styles.note, { color: theme.colors.muted }]}>Sign in to claim daily rewards and build a streak.</Text>
        ) : todayReward ? (
          <>
            <Text style={[styles.note, { color: theme.colors.muted }]}>
              🔥 {streak}-day streak · Today is Day {rewardDay}: +{todayReward.coins} coins, +{todayReward.xp} XP
              {claimedToday ? ' — already claimed today.' : ' — not claimed yet.'}
            </Text>
            <GameButton label="Claim in Profile" onPress={() => router.push('/(tabs)/profile')} variant="secondary" />
          </>
        ) : (
          <Text style={[styles.note, { color: theme.colors.muted }]}>Daily rewards are not set up yet.</Text>
        )}
      </View>

      {/* Daily Meme Challenge — driven by the live game_modes row. */}
      <View style={[styles.challenge, { backgroundColor: theme.colors.primary }]}>
        <Text style={styles.challengeEmoji}>📅</Text>
        <Text style={styles.challengeTitle}>Daily Meme Challenge</Text>
        <Text style={styles.challengeBody}>
          {dailyChallenge?.tagline ?? 'One fresh challenge every day — streaks earn rewards.'}
        </Text>
        {dailyChallenge?.enabled ? (
          <GameButton label="Play Today's Challenge" onPress={() => router.push('/game/daily-meme-challenge')} variant="secondary" />
        ) : (
          <GameButton label="Coming Soon — Stage 2" onPress={() => undefined} variant="secondary" disabled />
        )}
      </View>

      {/* Trending Categories — ranked by real live question count. */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Trending Categories</Text>
        <Text style={[styles.note, { color: theme.colors.muted }]}>
          Ranked by live question count — the meme library itself arrives in Stage 2.
        </Text>
        {loading && !data ? (
          <LoadingSkeleton lines={2} />
        ) : trending.length === 0 ? (
          <EmptyState title="No categories yet" message="Categories load from the live database." emoji="🗂️" />
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rail}>
            {trending.map((c) => (
              <MemeCard
                key={c.id}
                title={`${c.icon ?? ''} ${c.nameEn}`.trim()}
                subtitle={`${questionCountFor(c.id)} questions`}
                tag={c.countryCode ?? 'Global'}
                onPress={goToPlay}
              />
            ))}
          </ScrollView>
        )}
      </View>

      {/* All Categories */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Categories</Text>
        {loading && !data ? (
          <LoadingSkeleton lines={3} />
        ) : categories.length === 0 ? (
          <EmptyState title="No categories yet" message="Categories load from the live database." emoji="🗂️" />
        ) : (
          categories.map((c) => (
            <Pressable
              key={c.id}
              onPress={goToPlay}
              style={[styles.resultRow, { backgroundColor: theme.colors.surface }]}>
              <Text style={styles.resultEmoji}>{c.icon ?? '🗂️'}</Text>
              <View style={styles.resultText}>
                <Text style={[styles.resultTitle, { color: theme.colors.text }]}>{c.nameEn}</Text>
                <Text style={[styles.resultSub, { color: theme.colors.muted }]}>
                  {questionCountFor(c.id)} live questions
                  {c.isCountrySpecific && c.countryCode ? ` · ${c.countryCode}` : ''}
                </Text>
              </View>
              <Text style={[styles.resultGo, { color: theme.colors.primary }]}>Browse ›</Text>
            </Pressable>
          ))
        )}
      </View>

      {/* New Meme Quiz — a live round (Step 5), not a sample shell. */}
      <View style={[styles.quiz, { backgroundColor: theme.colors.surface }]}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>New Meme Quiz</Text>
        <Text style={[styles.note, { color: theme.colors.muted }]}>
          A quick warm-up round — 10 live questions from the Emoji Meme mode, scored on the server.
        </Text>
        <GameButton label="Start Quiz" onPress={() => router.push('/game/emoji-meme')} />
      </View>

      {/* Continue Playing — live unfinished session, if any. */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Continue Playing</Text>
        {loading && !data ? (
          <LoadingSkeleton lines={2} />
        ) : !user ? (
          <EmptyState title="Sign in to track your games" message="Your unfinished games will show up here once you sign in." emoji="🎮" />
        ) : activeSession && sessionMode ? (
          <View style={[styles.resume, { backgroundColor: theme.colors.surface }]}>
            <Text style={[styles.resumeTitle, { color: theme.colors.text }]}>
              {sessionMode.emoji} {sessionMode.title}
            </Text>
            <Text style={[styles.note, { color: theme.colors.muted }]}>
              Started {new Date(activeSession.startedAt).toLocaleDateString()}
              {sessionCategory ? ` · ${sessionCategory.nameEn}` : ''}
              {activeSession.difficulty ? ` · ${activeSession.difficulty}` : ''}
            </Text>
            <GameButton label="Resume" onPress={() => router.push(`/game/${activeSession.gameMode}`)} />
          </View>
        ) : (
          <EmptyState title="No game in progress yet" message="Start a game from the Play tab and it will show up here." emoji="🎮" />
        )}
      </View>

      {/* Featured Creators + Weekly Champions */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Featured Creators</Text>
        <EmptyState title="No creators yet — coming in Stage 3" message="Creator profiles and the creator leaderboard arrive with Community in Stage 3." emoji="⭐" />
      </View>
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Weekly Champions</Text>
        <EmptyState title="No champions yet" message="Weekly champions are decided by real play in Stage 3 — no invented winners." emoji="🏆" />
      </View>

      {/* Recommended Games */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Recommended Games</Text>
        {loading && !data ? (
          <LoadingSkeleton lines={3} />
        ) : (
          recommended.map((m) => (
            <Pressable
              key={m.id}
              onPress={() => router.push(`/game/${m.id}`)}
              style={[styles.resultRow, { backgroundColor: theme.colors.surface }]}>
              <Text style={styles.resultEmoji}>{m.emoji}</Text>
              <View style={styles.resultText}>
                <Text style={[styles.resultTitle, { color: theme.colors.text }]}>{m.title}</Text>
                <Text style={[styles.resultSub, { color: theme.colors.muted }]}>
                  {m.difficulty} · {m.questionCount > 0 ? `${m.questionCount} live questions` : 'No live questions loaded'}
                </Text>
              </View>
              <Text style={[styles.resultGo, { color: theme.colors.primary }]}>Play ›</Text>
            </Pressable>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bell: { fontSize: 22, padding: 4 },
  challenge: { borderRadius: 20, gap: 8, marginTop: 16, padding: 20 },
  challengeBody: { color: '#FFFFFF', fontSize: 14, opacity: 0.9 },
  challengeEmoji: { fontSize: 28 },
  challengeTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  greeting: { fontSize: 12 },
  header: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  headerText: { flex: 1 },
  name: { fontSize: 17, fontWeight: '800' },
  note: { fontSize: 12, marginBottom: 10, marginTop: 2 },
  noteBox: { borderRadius: 12, marginTop: 12, padding: 12 },
  noteText: { fontSize: 13, lineHeight: 18 },
  quiz: { borderRadius: 16, gap: 10, marginTop: 16, padding: 16 },
  rail: { marginTop: 4 },
  resultEmoji: { fontSize: 26 },
  resultGo: { fontSize: 14, fontWeight: '800' },
  resultRow: { alignItems: 'center', borderRadius: 14, flexDirection: 'row', gap: 12, marginBottom: 8, padding: 12 },
  resultSub: { fontSize: 12, marginTop: 2 },
  resultText: { flex: 1 },
  resultTitle: { fontSize: 15, fontWeight: '700' },
  resume: { borderRadius: 16, gap: 8, padding: 16 },
  resumeTitle: { fontSize: 16, fontWeight: '800' },
  rewards: { borderRadius: 16, gap: 10, marginTop: 16, padding: 16 },
  search: { borderRadius: 999, borderWidth: 1, fontSize: 15, marginTop: 14, paddingHorizontal: 16, paddingVertical: 11 },
  section: { marginTop: 20 },
  sectionTitle: { fontSize: 18, fontWeight: '800' },
});
