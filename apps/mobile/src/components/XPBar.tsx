import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';

export interface XPBarProps {
  /** Total XP earned (all levels). */
  level: number;
  xp: number;
}

/**
 * Cumulative XP to have *completed* `level` — mirrors
 * packages/shared/src/game-logic.ts xpForLevel. Level 1 spans 0–99 XP.
 */
function xpForLevel(level: number): number {
  if (level <= 0) return 0;
  return (100 * level * (level + 1)) / 2;
}

export function XPBar({ level, xp }: XPBarProps) {
  const { theme } = useTheme();
  const xpAtLevelStart = xpForLevel(level - 1);
  const xpAtLevelEnd = xpForLevel(level);
  const needed = xpAtLevelEnd - xpAtLevelStart;
  const intoLevel = Math.max(0, xp - xpAtLevelStart);
  const fraction = needed > 0 ? Math.max(0, Math.min(1, intoLevel / needed)) : 0;
  return (
    <View>
      <View style={styles.row}>
        <Text style={[styles.label, { color: theme.colors.text }]}>Level {level}</Text>
        <Text style={[styles.label, { color: theme.colors.muted }]}>
          {intoLevel} / {needed} XP
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: theme.colors.border }]}>
        <View style={[styles.fill, { width: `${fraction * 100}%`, backgroundColor: theme.colors.primary }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { borderRadius: 999, height: 8 },
  label: { fontSize: 12, fontWeight: '700' },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  track: { borderRadius: 999, height: 8, overflow: 'hidden' },
});
