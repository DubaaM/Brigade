import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

export default function AppInput({ label, ...props }: TextInputProps & { label: string }) {
  const { colors, scheme } = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <TextInput
        {...props}
        accessibilityLabel={label}
        keyboardAppearance={scheme}
        placeholderTextColor={colors.muted}
        selectionColor={colors.accent}
        style={[styles.input, { color: colors.text, backgroundColor: colors.input, borderColor: colors.border }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600' },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
});
