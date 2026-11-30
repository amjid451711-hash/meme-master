import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { GameButton } from '../src/components';
import { useAuth } from '../src/services/auth';
import { useTheme } from '../src/theme';

/**
 * Sign-in / sign-up screen (Stage 1, Step 3).
 * Email + password via Supabase Auth; Google + Apple via PKCE OAuth.
 * OAuth buttons only work once the provider is enabled in the Supabase
 * dashboard (Auth > Providers) with real client IDs — until then
 * Supabase returns "provider is not enabled" and that message is shown
 * here instead of pretending the button worked.
 */
export default function AuthScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const auth = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const submitEmail = async () => {
    setError(null);
    setInfo(null);
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    if (mode === 'signup' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signin') {
        await auth.signInWithEmail(email, password);
      } else {
        const { needsEmailConfirmation } = await auth.signUpWithEmail(email, password);
        if (needsEmailConfirmation) {
          setInfo('Account created — check your email for the confirmation link, then sign in.');
          setMode('signin');
          return;
        }
      }
      router.replace('/setup-profile');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const submitOAuth = async (provider: 'google' | 'apple') => {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await auth.signInWithOAuth(provider);
      router.replace('/setup-profile');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const inputStyle = { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, color: theme.colors.text };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Text style={styles.logo}>😂</Text>
      <Text style={[styles.title, { color: theme.colors.text }]}>MEME MASTER</Text>
      <Text style={[styles.tagline, { color: theme.colors.muted }]}>Guess It. Laugh. Challenge Everyone.</Text>

      {!auth.backendConfigured ? (
        <Text style={[styles.warning, { color: theme.colors.amber }]}>
          Backend not configured yet — set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env to enable sign-in.
        </Text>
      ) : null}

      <View style={styles.modeRow}>
        <Pressable onPress={() => setMode('signin')}>
          <Text style={[styles.mode, { color: mode === 'signin' ? theme.colors.primary : theme.colors.muted }]}>Sign in</Text>
        </Pressable>
        <Pressable onPress={() => setMode('signup')}>
          <Text style={[styles.mode, { color: mode === 'signup' ? theme.colors.primary : theme.colors.muted }]}>Create account</Text>
        </Pressable>
      </View>

      <TextInput
        style={[styles.input, inputStyle]}
        placeholder="Email"
        placeholderTextColor={theme.colors.muted}
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={[styles.input, inputStyle]}
        placeholder="Password"
        placeholderTextColor={theme.colors.muted}
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      {error ? <Text style={[styles.error, { color: theme.colors.danger }]}>{error}</Text> : null}
      {info ? <Text style={[styles.info, { color: theme.colors.success }]}>{info}</Text> : null}

      <GameButton
        label={busy ? 'Please wait…' : mode === 'signin' ? 'Sign in with email' : 'Create account'}
        onPress={submitEmail}
        disabled={busy || !auth.backendConfigured}
      />

      <Text style={[styles.or, { color: theme.colors.muted }]}>or continue with</Text>
      <View style={styles.oauthRow}>
        <GameButton label="Google" variant="secondary" onPress={() => submitOAuth('google')} disabled={busy || !auth.backendConfigured} />
        <GameButton label="Apple" variant="secondary" onPress={() => submitOAuth('apple')} disabled={busy || !auth.backendConfigured} />
      </View>

      <Text style={[styles.note, { color: theme.colors.muted }]}>
        Google / Apple sign-in needs the provider enabled in Supabase Auth with real client IDs. Email sign-in works without that setup.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24 },
  error: { fontSize: 14, marginBottom: 12, textAlign: 'center' },
  info: { fontSize: 14, marginBottom: 12, textAlign: 'center' },
  input: { borderRadius: 12, borderWidth: 1, fontSize: 16, marginBottom: 12, paddingHorizontal: 14, paddingVertical: 12 },
  logo: { fontSize: 56, textAlign: 'center' },
  mode: { fontSize: 17, fontWeight: '800' },
  modeRow: { flexDirection: 'row', gap: 24, justifyContent: 'center', marginBottom: 20, marginTop: 24 },
  note: { fontSize: 12, lineHeight: 17, marginTop: 20, textAlign: 'center' },
  oauthRow: { flexDirection: 'row', gap: 12, justifyContent: 'center', marginTop: 4 },
  or: { fontSize: 14, marginVertical: 16, textAlign: 'center' },
  tagline: { fontSize: 15, marginTop: 6, textAlign: 'center' },
  title: { fontSize: 28, fontWeight: '900', letterSpacing: 1, marginTop: 12, textAlign: 'center' },
  warning: { fontSize: 14, lineHeight: 20, marginTop: 16, textAlign: 'center' },
});
