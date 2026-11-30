import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EmptyState, ErrorState, GameButton, LeaderboardRow, LoadingSkeleton } from '../../src/components';
import { useAuth } from '../../src/services/auth';
import {
  PAKISTAN_COUNTRY_CODE,
  useLeaderboard,
  type LeaderboardScope,
} from '../../src/services/leaderboard';
import { useTheme } from '../../src/theme';

const SCOPES: { id: LeaderboardScope; label: string }[] = [
  { id: 'world', label: '🌍 World' },
  { id: 'country', label: '🇵🇰 Pakistan' },
  { id: 'friends', label: '👥 Friends' },
];

/**
 * Compete / leaderboards (Stage 1, Step 6) — reads LIVE rows from
 * leaderboard_entries, joined to users for names/avatars. Ranks are
 * server-written only; the app never invents a player or a score.
 *
 * Today every board is empty: no server-scored game has been played
 * yet (the Edge Functions are not deployed, so no game_results or
 * leaderboard rows exist) and no scheduled refresh job populates the
 * table. The screen therefore shows an honest "no players ranked yet"
 * state with a Play CTA — never fake rows. Friends has no friends
 * system at all in Stage 1 (Stage 3), so its tab is an honest empty
 * state too. Weekly/monthly champions and per-mode boards are Stage 3:
 * leaderboard_entries has no game_mode column and game_results is
 * RLS own-rows-only, so a global per-mode board cannot be built from
 * the app in Stage 1.
 */
export default function CompeteScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const [scope, setScope] = useState<LeaderboardScope>('world');
  const { data, loading, error, refresh } = useLeaderboard(scope, user?.id ?? null);

  const backendLive = data !== null && data.backendConfigured;
  const myEntry = data?.myEntry ?? null;

  const emptyTitle =
    scope === 'friends'
      ? 'Friends leaderboards — coming in Stage 3'
      : scope === 'country'
        ? 'No players ranked in Pakistan yet'
        : 'No players ranked yet';
  const emptyMessage =
    scope === 'friends'
      ? 'Add friends and compare scores when the friends system arrives in Stage 3.'
      : 'Ranks come only from real games scored on the server. No games have been played yet — be the first to get ranked.';

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}>
      <Text style={[styles.title, { color: theme.colors.text }]}>Compete</Text>
      <Text style={[styles.subtitle, { color: theme.colors.muted }]}>
        Top 100, from server-scored games only — no invented scores.
      </Text>

      {/* Scope tabs */}
      <View style={styles.tabs} accessibilityRole="tablist">
        {SCOPES.map((s) => (
          <Pressable
            key={s.id}
            onPress={() => setScope(s.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: scope === s.id }}
            accessibilityLabel={`${s.label} leaderboard`}
            style={[
              styles.tab,
              {
                backgroundColor: scope === s.id ? theme.colors.primary : theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}>
            <Text style={[styles.tabText, { color: scope === s.id ? '#FFFFFF' : theme.colors.text }]}>{s.label}</Text>
          </Pressable>
        ))}
      </View>

      {data && !data.backendConfigured ? (
        <View style={[styles.noteBox, { backgroundColor: theme.colors.surface }]}>
          <Text style={[styles.noteText, { color: theme.colors.muted }]}>
            Backend not configured — leaderboards need EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in
            .env to load live ranks.
          </Text>
        </View>
      ) : null}

      {error ? <ErrorState title="Could not load the leaderboard" message={error} onRetry={refresh} /> : null}

      {/* Your rank — honest "not ranked yet" when there is no row. */}
      {backendLive && !error && user ? (
        <View style={[styles.mine, { backgroundColor: theme.colors.surface }]}>
          <Text style={[styles.mineTitle, { color: theme.colors.text }]}>Your rank</Text>
          {loading && !data ? (
            <LoadingSkeleton lines={1} />
          ) : myEntry ? (
            <Text style={[styles.mineText, { color: theme.colors.muted }]}>
              {myEntry.rank !== null ? `#${myEntry.rank}` : 'Not ranked yet'} · {myEntry.score} points
              {scope === 'country' ? ` · Pakistan (${PAKISTAN_COUNTRY_CODE})` : ''}
            </Text>
          ) : (
            <Text style={[styles.mineText, { color: theme.colors.muted }]}>
              No server scores yet — play a game to get ranked.
            </Text>
          )}
        </View>
      ) : null}

      {loading && !data ? (
        <LoadingSkeleton lines={5} />
      ) : !error && backendLive && data ? (
        data.entries.length === 0 ? (
          <View style={styles.section}>
            <EmptyState title={emptyTitle} message={emptyMessage} emoji="🏆" />
            {scope !== 'friends' ? (
              <View style={styles.cta}>
                <GameButton label="Play now" onPress={() => router.push('/(tabs)/play')} />
              </View>
            ) : null}
          </View>
        ) : (
          <View style={styles.section}>
            {data.entries.map((entry, i) => (
              <LeaderboardRow
                key={entry.userId}
                rank={i + 1}
                name={entry.name}
                score={entry.score}
                emoji={entry.avatarEmoji}
                isMe={entry.userId === user?.id}
              />
            ))}
            <Text style={[styles.note, { color: theme.colors.muted }]}>
              Showing the top {data.entries.length}. Ranks update when the server leaderboard refresh runs — weekly and
              monthly champions arrive in Stage 3.
            </Text>
          </View>
        )
      ) : null}

      {!user ? (
        <Text style={[styles.note, { color: theme.colors.muted }]}>
          Sign in to see your own rank on the board.
        </Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { gap: 16, padding: 16, paddingBottom: 32 },
  cta: { marginTop: 12 },
  mine: { borderRadius: 14, gap: 4, padding: 14 },
  mineText: { fontSize: 14, lineHeight: 20 },
  mineTitle: { fontSize: 15, fontWeight: '800' },
  note: { fontSize: 12, lineHeight: 18, marginTop: 12, textAlign: 'center' },
  noteBox: { borderRadius: 12, padding: 12 },
  noteText: { fontSize: 13, lineHeight: 18 },
  section: { gap: 8 },
  subtitle: { fontSize: 14, marginTop: -8 },
  tab: { borderRadius: 999, borderWidth: 1, flex: 1, paddingHorizontal: 10, paddingVertical: 10 },
  tabText: { fontSize: 13, fontWeight: '800', textAlign: 'center' },
  tabs: { flexDirection: 'row', gap: 8 },
  title: { fontSize: 26, fontWeight: '900' },
});
