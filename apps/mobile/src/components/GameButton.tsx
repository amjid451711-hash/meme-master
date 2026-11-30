import { Pressable, StyleSheet, Text } from 'react-native';
import { useTheme } from '../theme';

export interface GameButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'success';
  disabled?: boolean;
}

export function GameButton({ label, onPress, variant = 'primary', disabled = false }: GameButtonProps) {
  const { theme } = useTheme();
  const background =
    variant === 'primary'
      ? theme.colors.primary
      : variant === 'secondary'
        ? theme.colors.surface
        : variant === 'danger'
          ? theme.colors.danger
          : theme.colors.success;
  const color = variant === 'secondary' ? theme.colors.text : theme.colors.onPrimary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: background, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
      ]}>
      <Text style={[styles.label, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', borderRadius: 999, paddingHorizontal: 20, paddingVertical: 14 },
  label: { fontSize: 16, fontWeight: '800' },
});
