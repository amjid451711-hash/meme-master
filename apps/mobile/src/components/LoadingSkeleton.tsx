import { StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';

export interface LoadingSkeletonProps {
  lines?: number;
}

/** Grey placeholder blocks shown while local content loads. */
export function LoadingSkeleton({ lines = 3 }: LoadingSkeletonProps) {
  const { theme } = useTheme();
  return (
    <View style={styles.wrap}>
      {Array.from({ length: lines }, (_, i) => (
        <View key={i} style={[styles.line, { backgroundColor: theme.colors.border, width: `${92 - i * 12}%` }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { borderRadius: 8, height: 16, marginBottom: 10 },
  wrap: { paddingVertical: 8 },
});
