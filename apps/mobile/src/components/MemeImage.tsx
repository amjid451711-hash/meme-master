import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { useTheme } from '../theme';

interface MemeImageProps {
  source: ImageSourcePropType;
}

/**
 * The meme picture for a game question.
 *
 * The picture is shown whole (contain) in a fixed-height frame, with a
 * slow zoom (Ken Burns) so the still picture feels alive while the
 * timer runs. The parent re-mounts it per question (key={questionId}),
 * so the zoom restarts on every new question.
 */
export function MemeImage({ source }: MemeImageProps) {
  const { theme } = useTheme();
  // Lazy initializer (not a ref): the lint flags reading .current during
  // render, and the value must be created exactly once per mount.
  const [scale] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const animation = Animated.timing(scale, {
      toValue: 1.08,
      duration: 9000,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [scale]);

  return (
    <View style={[styles.frame, { borderColor: theme.colors.border }]}>
      <Animated.Image
        source={source}
        style={[styles.image, { transform: [{ scale }] }]}
        resizeMode="contain"
        accessibilityRole="image"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    height: 240,
    overflow: 'hidden',
  },
  image: { height: '100%', width: '100%' },
});
