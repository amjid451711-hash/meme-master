import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';
import { Avatar } from './Avatar';

export interface LeaderboardRowProps {
  rank: number;
  name: string;
  score: number;
  isMe?: boolean;
  /** Stage 1 avatar emoji (stored in users.avatar_url). */
  emoji?: string | null;
}

/**
 * One leaderboard row, fed ONLY by real server rows from
 * leaderboard_entries (see src/services/leaderboard.ts). When the
 * board is empty the screen shows an EmptyState instead of rows —
 * no player or score is ever invented.
 */
export function LeaderboardRow({ rank, name, score, isMe = false, emoji }: LeaderboardRowProps) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.row,
        { backgroundColor: isMe ? theme.colors.surface : 'transparent', borderColor: theme.colors.border },
      ]}>
      <Text style={[styles.rank, { color: theme.colors.muted }]}>#{rank}</Text>
      <Avatar name={name} size={36} emoji={emoji ?? undefined} />
      <Text style={[styles.name, { color: theme.colors.text }]} numberOfLines={1}>
        {name}
        {isMe ? ' (you)' : ''}
      </Text>
      <Text style={[styles.score, { color: theme.colors.primary }]}>{score}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  name: { flex: 1, fontSize: 15, fontWeight: '700' },
  rank: { fontSize: 14, fontWeight: '800', width: 36 },
  row: { alignItems: 'center', borderRadius: 12, borderWidth: 1, flexDirection: 'row', gap: 10, padding: 10 },
  score: { fontSize: 15, fontWeight: '800' },
});
