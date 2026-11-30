import { ScrollView, StyleSheet, Text } from 'react-native';
import { EmptyState } from '../../src/components';
import { useTheme } from '../../src/theme';

export default function CommunityScreen() {
  const { theme } = useTheme();
  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]} contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: theme.colors.text }]}>Community</Text>
      <EmptyState
        title="Community & Creator Hub — coming in Stage 3"
        message="Creator profiles, collections, Guess the Creator and the creator leaderboard arrive in Stage 3."
        emoji="👥"
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { gap: 16, padding: 16 },
  title: { fontSize: 26, fontWeight: '900' },
});
