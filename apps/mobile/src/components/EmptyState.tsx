import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';

export interface EmptyStateProps {
  title: string;
  message: string;
  emoji?: string;
}

export function EmptyState({ title, message, emoji = '🫥' }: EmptyStateProps) {
  const { theme } = useTheme();
  return (
    <View style={[styles.box, { backgroundColor: theme.colors.surface }]}>
      <Text style={styles.emoji}>{emoji}</Text>
      <Text style={[styles.title, { color: theme.colors.text }]}>{title}</Text>
      <Text style={[styles.message, { color: theme.colors.muted }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', borderRadius: 16, padding: 24 },
  emoji: { fontSize: 36 },
  message: { fontSize: 14, marginTop: 6, textAlign: 'center' },
  title: { fontSize: 16, fontWeight: '800', marginTop: 10, textAlign: 'center' },
});
