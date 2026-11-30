import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';

export interface AvatarProps {
  name?: string;
  size?: number;
  emoji?: string;
}

export function Avatar({ name = 'Guest', size = 44, emoji }: AvatarProps) {
  const { theme } = useTheme();
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.colors.primary }]}>
      <Text style={[styles.text, { fontSize: size * 0.45 }]}>{emoji ?? initial}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  text: { color: '#FFFFFF', fontWeight: '800' },
});
