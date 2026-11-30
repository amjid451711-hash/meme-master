import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Avatar, GameButton } from '../src/components';
import { AVATAR_OPTIONS, useAuth, validateUsername } from '../src/services/auth';
import { useTheme } from '../src/theme';

/**
 * First-run profile setup (Stage 1, Step 3): pick a unique username,
 * a display name and an avatar. Shown after sign-in when the user has
 * no username yet. Username uniqueness is enforced by the public.users
 * citext UNIQUE constraint as well as the availability check.
 */
export default function SetupProfileScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const auth = useAuth();
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [avatar, setAvatar] = useState<string>(AVATAR_OPTIONS[0] ?? '😂');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setError(null);
    const validationError = validateUsername(username);
    if (validationError) {
      setError(validationError);
      return;
    }
    setBusy(true);
    try {
      const available = await auth.checkUsernameAvailable(username);
      if (!available) {
        setError('That username is already taken.');
        return;
      }
      await auth.claimUsername(username, displayName.trim() || username.trim(), avatar);
      router.replace('/(tabs)');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const inputStyle = { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, color: theme.colors.text };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Text style={[styles.title, { color: theme.colors.text }]}>Pick your username</Text>
      <Text style={[styles.subtitle, { color: theme.colors.muted }]}>
        This is how other players will see you on leaderboards.
      </Text>

      <View style={styles.avatars}>
        {AVATAR_OPTIONS.map((emoji) => (
          <Pressable
            key={emoji}
            onPress={() => setAvatar(emoji)}
            style={[styles.avatarPick, { borderColor: avatar === emoji ? theme.colors.primary : theme.colors.border }]}>
            <Avatar name={displayName || username || 'M'} size={48} emoji={emoji} />
          </Pressable>
        ))}
      </View>

      <TextInput
        style={[styles.input, inputStyle]}
        placeholder="username (lowercase, numbers, _)"
        placeholderTextColor={theme.colors.muted}
        autoCapitalize="none"
        value={username}
        onChangeText={setUsername}
      />
      <TextInput
        style={[styles.input, inputStyle]}
        placeholder="Display name (optional)"
        placeholderTextColor={theme.colors.muted}
        value={displayName}
        onChangeText={setDisplayName}
      />

      {error ? <Text style={[styles.error, { color: theme.colors.danger }]}>{error}</Text> : null}

      <GameButton label={busy ? 'Saving…' : 'Save and start playing'} onPress={save} disabled={busy} />
      <Pressable onPress={() => router.replace('/(tabs)')} style={styles.skip}>
        <Text style={{ color: theme.colors.muted }}>Skip for now</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  avatarPick: { borderRadius: 999, borderWidth: 2, padding: 3 },
  avatars: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginVertical: 20 },
  container: { flex: 1, justifyContent: 'center', padding: 24 },
  error: { fontSize: 14, marginBottom: 12, textAlign: 'center' },
  input: { borderRadius: 12, borderWidth: 1, fontSize: 16, marginBottom: 12, paddingHorizontal: 14, paddingVertical: 12 },
  skip: { alignSelf: 'center', marginTop: 16, padding: 8 },
  subtitle: { fontSize: 15, lineHeight: 21, marginTop: 8, textAlign: 'center' },
  title: { fontSize: 26, fontWeight: '900', textAlign: 'center' },
});
