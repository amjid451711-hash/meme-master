import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';

export function ScorePop({ points, label = 'points' }: { points: number; label?: string }) {
  const { theme } = useTheme();
  return (
    <View style={[styles.pop, { backgroundColor: theme.colors.lime }]}>
      <Text style={styles.points}>+{points}</Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { color: '#0F1226', fontSize: 12, fontWeight: '700' },
  points: { color: '#0F1226', fontSize: 24, fontWeight: '900' },
  pop: { alignItems: 'center', borderRadius: 16, paddingHorizontal: 20, paddingVertical: 12 },
});
