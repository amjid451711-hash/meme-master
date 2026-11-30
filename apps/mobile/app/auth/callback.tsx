import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../src/services/auth';
import { useTheme } from '../../src/theme';

/**
 * OAuth callback landing route. The PKCE code exchange normally happens
 * in the AuthProvider (openAuthSessionAsync returns the URL, and the
 * Linking listener also handles deep links). This screen exists so the
 * router has somewhere to land if the OS delivers the redirect here:
 * it waits for the session, then routes to profile setup or the tabs.
 */
export default function AuthCallbackScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const { session, profile, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    const timer = setTimeout(() => {
      if (!session) {
        router.replace('/auth');
      } else if (!profile?.username) {
        router.replace('/setup-profile');
      } else {
        router.replace('/(tabs)');
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [loading, session, profile, router]);

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Text style={[styles.text, { color: theme.colors.text }]}>Signing you in…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  text: { fontSize: 17, fontWeight: '700' },
});
