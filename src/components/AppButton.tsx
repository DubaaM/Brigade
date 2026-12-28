import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

type Props = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'text' | 'accept' | 'reject';
  style?: StyleProp<ViewStyle>;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  loading?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  expanded?: boolean;
  iconOnly?: boolean;
};

export default function AppButton({
  title, onPress, disabled = false, variant = 'primary', style, icon, loading = false,
  accessibilityLabel, accessibilityHint, expanded, iconOnly = false,
}: Props) {
  const { colors } = useTheme();
  const unavailable = disabled || loading;
  const backgroundColor = variant === 'accept' ? colors.successFill
    : variant === 'reject' ? colors.destructiveFill : 'transparent';
  const borderColor = variant === 'secondary' ? colors.border : 'transparent';
  const textColor = variant === 'primary' || variant === 'accept' || variant === 'reject'
    ? colors.onPrimary : colors.text;
  const iconColor = iconOnly && variant === 'secondary' ? colors.muted : textColor;
  return (
    <Pressable
      cssInterop={false}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (iconOnly ? title : undefined)}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: unavailable, busy: loading, expanded }}
      disabled={unavailable}
      onPress={(event) => {
        event.stopPropagation();
        if (!unavailable) onPress();
      }}
      style={({ pressed }) => [
        styles.button, { backgroundColor, borderColor, borderWidth: variant === 'secondary' ? 1 : 0 }, iconOnly && styles.iconOnly,
        style, unavailable ? styles.unavailable : pressed && styles.pressed,
      ]}>
      {variant === 'primary' && <View pointerEvents="none" className="bg-brand" style={styles.primaryBackground} />}
      {loading ? <ActivityIndicator color={textColor} /> : icon ? <Ionicons name={icon} size={19} color={iconColor} /> : null}
      {!iconOnly && <Text style={[styles.label, { color: textColor }]}>{title}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 50, borderRadius: 14, overflow: 'hidden', flexDirection: 'row',
    gap: 8, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16 },
  primaryBackground: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  iconOnly: { width: 50, paddingHorizontal: 0 },
  label: { fontSize: 16, fontWeight: '600', textAlign: 'center', flexShrink: 1 },
  pressed: { opacity: 0.85 },
  unavailable: { opacity: 0.5 },
});
