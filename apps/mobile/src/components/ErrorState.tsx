import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';
import { GameButton } from './GameButton';

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({ title = 'Something went wrong', message, onRetry }: ErrorStateProps) {
  const { theme } = useTheme();
  return (
    <View style={[styles.box, { backgroundColor: theme.colors.surface }]}>
      <Text style={styles.emoji}>⚠️</Text>
      <Text style={[styles.title, { color: theme.colors.text }]}>{title}</Text>
      <Text style={[styles.message, { color: theme.colors.muted }]}>{message}</Text>
      {onRetry ? <GameButton label="Try again" onPress={onRetry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', borderRadius: 16, gap: 8, padding: 24 },
  emoji: { fontSize: 36 },
  message: { fontSize: 14, textAlign: 'center' },
  title: { fontSize: 16, fontWeight: '800', textAlign: 'center' },
});
