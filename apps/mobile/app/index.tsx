import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../src/services/auth';
import { useAppState } from '../src/store/appState';

/**
 * Splash gate: shows the brand splash, then routes.
 *   first run            -> /onboarding
 *   not signed in        -> /auth
 *   signed in, no username -> /setup-profile
 *   signed in, profile ready -> /(tabs)
 * Waits for the auth session check before routing, so a returning
 * player is not flashed through the sign-in screen.
 */
export default function SplashScreen() {
  const { hasSeenOnboarding } = useAppState();
  const { loading, session, profile } = useAuth();
  const router = useRouter();
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSplashDone(true), 1200);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!splashDone || loading) return;
    if (!hasSeenOnboarding) {
      router.replace('/onboarding');
    } else if (!session) {
      router.replace('/auth');
    } else if (!profile?.username) {
      router.replace('/setup-profile');
    } else {
      router.replace('/(tabs)');
    }
  }, [splashDone, loading, hasSeenOnboarding, session, profile, router]);

  return (
    <View style={[styles.container, { backgroundColor: '#0F1226' }]}>
      <Text style={styles.logo}>😂</Text>
      <Text style={styles.title}>MEME MASTER</Text>
      <Text style={styles.tagline}>Guess It. Laugh. Challenge Everyone.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  logo: { fontSize: 72 },
  tagline: { color: '#A7ACCE', fontSize: 15, marginTop: 8 },
  title: { color: '#FFFFFF', fontSize: 34, fontWeight: '900', letterSpacing: 2, marginTop: 16 },
});
