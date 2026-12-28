import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

export default function GlassCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors, scheme } = useTheme();
  const containerStyle = [styles.card, { borderColor: colors.border }, style];
  const content = <View style={[styles.content, { backgroundColor: colors.surface }]}>{children}</View>;

  if (Platform.OS === 'android') {
    return <View style={containerStyle}>{content}</View>;
  }
  return (
    <BlurView intensity={35} tint={scheme} style={containerStyle}>
      {content}
    </BlurView>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  content: { padding: 18, gap: 12 },
});
