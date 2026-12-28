import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import type { AppearancePreference } from '../theme/appearance';

const options: { value: AppearancePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export default function AppearanceControl() {
  const { colors, preference, ready, saving, error, setPreference } = useTheme();
  const disabled = !ready || saving;
  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: colors.muted }]}>Appearance</Text>
      <View accessibilityRole="radiogroup" style={styles.options}>
        {options.map((option) => {
          const selected = preference === option.value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ checked: selected, disabled }}
              disabled={disabled}
              onPress={() => { void setPreference(option.value); }}
              style={[
                styles.option,
                {
                  backgroundColor: selected ? colors.accentSurface : colors.surface,
                  borderColor: selected ? colors.accent : colors.border,
                },
              ]}>
              <Text style={[styles.optionText, { color: selected ? colors.accent : colors.text }]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {error ? <Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 7 },
  label: { fontSize: 12, fontWeight: '700' },
  options: { flexDirection: 'row', gap: 8 },
  option: { flex: 1, minHeight: 48, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderRadius: 999, paddingHorizontal: 8 },
  optionText: { fontSize: 13, fontWeight: '700' },
});
