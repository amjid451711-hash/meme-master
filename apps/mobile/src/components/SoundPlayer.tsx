import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  type AudioSource,
} from 'expo-audio';
import { useTheme } from '../theme';

/**
 * Meme sound player for the Guess the Meme Sound mode (2026-12-01).
 *
 * Plays the sound once when the question appears — the game screen
 * remounts this component per question (key={question.id}), so each
 * question gets a fresh player and auto-plays. A replay button lets
 * the player hear it again inside the 25–30 second timer.
 *
 * Silent-mode safe: playsInSilentMode is set so the sound is heard
 * even with the phone on silent — a sound game that stays silent
 * would be unplayable.
 */
export function SoundPlayer({ source }: { source: AudioSource }) {
  const player = useAudioPlayer(source);
  const status = useAudioPlayerStatus(player);
  const { theme } = useTheme();

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true });
    player.play();
  }, [player]);

  const replay = () => {
    player.seekTo(0);
    player.play();
  };

  return (
    <View style={[styles.frame, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <Text style={styles.emoji}>🔊</Text>
      <Text style={[styles.label, { color: theme.colors.text }]}>
        {status.playing ? 'Playing the meme sound…' : 'Tap Play to hear it again'}
      </Text>
      <Pressable onPress={replay} style={[styles.button, { backgroundColor: theme.colors.primary }]}>
        <Text style={styles.buttonText}>▶ Play Sound</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: 12, paddingHorizontal: 20, paddingVertical: 12 },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  emoji: { fontSize: 48, textAlign: 'center' },
  frame: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
    padding: 20,
  },
  label: { fontSize: 15, fontWeight: '700', textAlign: 'center' },
});
