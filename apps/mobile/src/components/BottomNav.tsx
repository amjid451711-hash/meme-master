import { usePathname, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';

/**
 * Standalone bottom nav (the tab navigator in app/(tabs) is the live
 * nav; this component is the reusable piece for screens outside tabs).
 * Every item navigates — no dead buttons.
 */
const ITEMS = [
  { label: 'Home', emoji: '🏠', href: '/(tabs)' as const },
  { label: 'Play', emoji: '🎮', href: '/(tabs)/play' as const },
  { label: 'Compete', emoji: '🏆', href: '/(tabs)/compete' as const },
  { label: 'Studio', emoji: '🎨', href: '/(tabs)/studio' as const },
  { label: 'Community', emoji: '👥', href: '/(tabs)/community' as const },
  { label: 'Profile', emoji: '👤', href: '/(tabs)/profile' as const },
] as const;

export function BottomNav() {
  const { theme } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  return (
    <View style={[styles.bar, { backgroundColor: theme.colors.card, borderTopColor: theme.colors.border }]}>
      {ITEMS.map((item) => {
        const active = pathname.includes(item.label.toLowerCase()) || (item.label === 'Home' && pathname === '/(tabs)');
        return (
          <Pressable
            key={item.label}
            onPress={() => router.push(item.href)}
            style={styles.item}
            accessibilityRole="button"
            accessibilityLabel={item.label}>
            <Text style={styles.emoji}>{item.emoji}</Text>
            <Text style={[styles.label, { color: active ? theme.colors.primary : theme.colors.muted }]}>{item.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: 1, flexDirection: 'row', paddingBottom: 8, paddingTop: 8 },
  emoji: { fontSize: 20, textAlign: 'center' },
  item: { alignItems: 'center', flex: 1 },
  label: { fontSize: 11, fontWeight: '700', marginTop: 2 },
});
