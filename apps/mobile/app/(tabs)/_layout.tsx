import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { useTheme } from '../../src/theme';

function TabIcon({ emoji }: { emoji: string }) {
  return <Text style={{ fontSize: 22 }}>{emoji}</Text>;
}

/** Bottom nav (6 tabs) per docs/UI_SCREENS.md. */
export default function TabLayout() {
  const { theme } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.muted,
        tabBarStyle: { backgroundColor: theme.colors.card, borderTopColor: theme.colors.border },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: () => <TabIcon emoji="🏠" /> }} />
      <Tabs.Screen name="play" options={{ title: 'Play', tabBarIcon: () => <TabIcon emoji="🎮" /> }} />
      <Tabs.Screen name="compete" options={{ title: 'Compete', tabBarIcon: () => <TabIcon emoji="🏆" /> }} />
      <Tabs.Screen name="studio" options={{ title: 'Meme Studio', tabBarIcon: () => <TabIcon emoji="🎨" /> }} />
      <Tabs.Screen name="community" options={{ title: 'Community', tabBarIcon: () => <TabIcon emoji="👥" /> }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: () => <TabIcon emoji="👤" /> }} />
    </Tabs>
  );
}
