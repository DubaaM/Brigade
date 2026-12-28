import { StyleSheet, Text, View } from 'react-native';
import { useShiftData } from '../hooks/ShiftDataProvider';
import { useTheme } from '../theme/ThemeProvider';
import AppButton from './AppButton';
import GlassCard from './GlassCard';

export default function ShiftDataStatus() {
  const { shifts, applications, error, retry } = useShiftData();
  const { colors } = useTheme();
  if (error) {
    return (
      <GlassCard>
        <Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text>
        <AppButton title="Try again" variant="secondary" onPress={retry} />
      </GlassCard>
    );
  }
  if (shifts && applications) return null;
  return (
    <View accessibilityLabel="Loading shifts and applications" style={styles.skeletons}>
      <Text style={{ color: colors.muted }}>Loading shifts...</Text>
      <View style={[styles.skeleton, { backgroundColor: colors.badge }]} />
      <View style={[styles.skeleton, { backgroundColor: colors.badge }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  skeletons: { gap: 12 },
  skeleton: { height: 72, borderRadius: 16 },
});
