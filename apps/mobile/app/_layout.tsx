import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '../src/services/auth';
import { AppStateProvider } from '../src/store/appState';
import { GameProvider } from '../src/store/useGameStore';
import { ThemeProvider, useTheme } from '../src/theme';

function RootStack() {
  const { mode } = useTheme();
  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="auth" />
        <Stack.Screen name="setup-profile" />
        <Stack.Screen name="auth/callback" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="game/[mode]" options={{ headerShown: true, title: 'Play' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <GameProvider>
            <AppStateProvider>
              <RootStack />
            </AppStateProvider>
          </GameProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
