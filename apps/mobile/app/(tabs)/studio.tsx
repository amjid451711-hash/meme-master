import { ScrollView, StyleSheet, Text } from 'react-native';
import { EmptyState } from '../../src/components';
import { useTheme } from '../../src/theme';

export default function StudioScreen() {
  const { theme } = useTheme();
  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]} contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: theme.colors.text }]}>Meme Studio</Text>
      <EmptyState
        title="Meme Studio — coming in Stage 2"
        message="The meme editor (upload, top/bottom text, fonts, stickers, templates) and community submissions arrive in Stage 2."
        emoji="🎨"
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { gap: 16, padding: 16 },
  title: { fontSize: 26, fontWeight: '900' },
});
