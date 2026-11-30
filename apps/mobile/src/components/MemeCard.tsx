import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';

export interface MemeCardProps {
  title: string;
  subtitle?: string;
  tag?: string;
  onPress?: () => void;
}

/**
 * Local sample card (Stage 1). Titles are placeholders only — no fake
 * user counts, likes, or analytics are shown anywhere on this card.
 */
export function MemeCard({ title, subtitle, tag, onPress }: MemeCardProps) {
  const { theme } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.colors.card, borderColor: theme.colors.border, opacity: pressed ? 0.85 : 1 },
      ]}>
      <View style={[styles.thumb, { backgroundColor: theme.colors.primary }]}>
        <Text style={styles.thumbText}>😂</Text>
      </View>
      {tag ? (
        <View style={[styles.tag, { backgroundColor: theme.colors.lime }]}>
          <Text style={[styles.tagText, { color: theme.colors.background === '#FFFFFF' ? '#0F1226' : '#0F1226' }]}>{tag}</Text>
        </View>
      ) : null}
      <Text style={[styles.title, { color: theme.colors.text }]} numberOfLines={2}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={[styles.subtitle, { color: theme.colors.muted }]} numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, marginRight: 12, padding: 10, width: 160 },
  subtitle: { fontSize: 12, marginTop: 2 },
  tag: { alignSelf: 'flex-start', borderRadius: 999, marginTop: 8, paddingHorizontal: 8, paddingVertical: 2 },
  tagText: { fontSize: 11, fontWeight: '700' },
  thumb: { alignItems: 'center', borderRadius: 12, height: 90, justifyContent: 'center' },
  thumbText: { fontSize: 36 },
  title: { fontSize: 14, fontWeight: '700', marginTop: 8 },
});
