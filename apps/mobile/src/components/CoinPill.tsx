import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';

export function CoinPill({ coins }: { coins: number }) {
  const { theme } = useTheme();
  return (
    <View style={[styles.pill, { backgroundColor: theme.colors.amber }]}>
      <Text style={styles.icon}>🪙</Text>
      <Text style={styles.text}>{coins}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  icon: { fontSize: 14 },
  pill: {
    alignItems: 'center',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  text: { color: '#0F1226', fontSize: 14, fontWeight: '800' },
});
