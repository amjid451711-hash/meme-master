import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';

export interface TimerRingProps {
  /** Seconds remaining. */
  secondsLeft: number;
  /** Total seconds for the round. */
  totalSeconds: number;
}

/**
 * SVG-free timer: a circular View whose border colour shifts as time
 * runs out, with the remaining seconds and a text progress readout.
 */
export function TimerRing({ secondsLeft, totalSeconds }: TimerRingProps) {
  const { theme } = useTheme();
  const fraction = totalSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 0;
  const percent = Math.round(fraction * 100);
  const borderColor = fraction > 0.5 ? theme.colors.lime : fraction > 0.25 ? theme.colors.amber : theme.colors.danger;
  return (
    <View style={[styles.ring, { borderColor, backgroundColor: theme.colors.surface }]}>
      <Text style={[styles.seconds, { color: theme.colors.text }]}>{secondsLeft}s</Text>
      <Text style={[styles.percent, { color: theme.colors.muted }]}>{percent}% left</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  percent: { fontSize: 11 },
  ring: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 5,
    height: 84,
    justifyContent: 'center',
    width: 84,
  },
  seconds: { fontSize: 22, fontWeight: '800' },
});
