import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GameButton } from '../src/components';
import { useAppState } from '../src/store/appState';
import { useTheme } from '../src/theme';

const SLIDES = [
  { emoji: '🤔', title: 'Guess It', body: 'Name the meme, the template, the sound — from a picture, an emoji, or a clip.' },
  { emoji: '😂', title: 'Laugh', body: 'Fresh memes every day, rated by real players. No recycled screenshots.' },
  { emoji: '🏆', title: 'Challenge Everyone', body: 'Beat your friends, climb the Pakistan and world leaderboards, and win daily challenges.' },
] as const;

export default function OnboardingScreen() {
  const { theme, toggleTheme, mode } = useTheme();
  const { markOnboardingSeen } = useAppState();
  const router = useRouter();
  const [slide, setSlide] = useState(0);
  const last = slide === SLIDES.length - 1;
  const current = SLIDES[slide];

  const finish = () => {
    markOnboardingSeen();
    // Back through the splash gate, which routes to sign-in (Step 3)
    // when there is no session, or to the tabs when signed in.
    router.replace('/');
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Pressable onPress={toggleTheme} style={styles.themeToggle}>
        <Text style={[styles.themeToggleText, { color: theme.colors.muted }]}>{mode === 'light' ? '🌙 Dark' : '☀️ Light'}</Text>
      </Pressable>
      <View style={styles.slide}>
        <Text style={styles.emoji}>{current.emoji}</Text>
        <Text style={[styles.title, { color: theme.colors.text }]}>{current.title}</Text>
        <Text style={[styles.body, { color: theme.colors.muted }]}>{current.body}</Text>
      </View>
      <View style={styles.dots}>
        {SLIDES.map((s, i) => (
          <View
            key={s.title}
            style={[styles.dot, { backgroundColor: i === slide ? theme.colors.primary : theme.colors.border }]}
          />
        ))}
      </View>
      <View style={styles.actions}>
        <Pressable onPress={finish}>
          <Text style={[styles.skip, { color: theme.colors.muted }]}>Skip</Text>
        </Pressable>
        {last ? (
          <GameButton label="Start Playing" onPress={finish} />
        ) : (
          <GameButton label="Next" onPress={() => setSlide((s) => s + 1)} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', padding: 24 },
  body: { fontSize: 16, lineHeight: 24, marginTop: 12, textAlign: 'center' },
  dot: { borderRadius: 999, height: 8, width: 8 },
  dots: { flexDirection: 'row', gap: 8, justifyContent: 'center', marginBottom: 16 },
  emoji: { fontSize: 80, textAlign: 'center' },
  container: { flex: 1 },
  skip: { fontSize: 16, fontWeight: '700' },
  slide: { flex: 1, justifyContent: 'center', paddingHorizontal: 32 },
  themeToggle: { alignSelf: 'flex-end', padding: 16 },
  themeToggleText: { fontSize: 14, fontWeight: '700' },
  title: { fontSize: 32, fontWeight: '900', marginTop: 24, textAlign: 'center' },
});
