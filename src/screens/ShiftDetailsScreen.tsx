import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';
import AppButton from '../components/AppButton';
import ScreenBackground from '../components/ScreenBackground';
import ShiftCard from '../components/ShiftCard';
import ShiftDataStatus from '../components/ShiftDataStatus';
import { useSession } from '../hooks/AuthProvider';
import { useShiftData } from '../hooks/ShiftDataProvider';
import { useShiftActions } from '../hooks/useShiftActions';
import { useExpandedShifts } from '../hooks/useExpandedShifts';
import { useTheme } from '../theme/ThemeProvider';
import type { AppUser, Role } from '../types';

function Details({ id, user, role }: { id: string | undefined; user: AppUser; role: Role }) {
  const { shifts, applications, error: loadError } = useShiftData();
  const { colors } = useTheme();
  const { busy, busyKey, decisionInProgress, error, apply, decide, withdraw, cancel } = useShiftActions(user);
  const { expandedIds, toggle } = useExpandedShifts();
  const shift = shifts?.find((item) => item.id === id);
  return (
    <ScreenBackground includeBottom={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppButton title="Back" variant="secondary" onPress={() => {
          if (router.canGoBack()) router.back();
          else router.navigate('/(tabs)/calendar');
        }} />
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Shift details</Text>
        <ShiftDataStatus />
        {error ? <Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text> : null}
        {!loadError && shifts && applications && (shift ? (
          <ShiftCard shift={shift} applications={applications} user={user} role={role} detailed
            busy={busy} loading={busyKey === shift.id} decisionInProgress={decisionInProgress}
            expanded={expandedIds.has(shift.id)} onToggleApplicants={toggle} applicationsReady onApply={apply} onDecide={decide}
            onWithdraw={withdraw} onCancel={cancel} />
        ) : <Text accessibilityRole="alert" style={{ color: colors.error }}>Shift not found.</Text>)}
      </ScrollView>
    </ScreenBackground>
  );
}

export default function ShiftDetailsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const session = useSession();
  if (session.status !== 'ready') return null;
  return <Details id={id} user={session.user} role={session.role} />;
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 28, gap: 16 },
  title: { fontSize: 24, fontWeight: '700' },
});
