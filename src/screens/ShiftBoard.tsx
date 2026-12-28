import { FlatList, StyleSheet, Text, View } from 'react-native';
import ShiftCard from '../components/ShiftCard';
import ShiftDataStatus from '../components/ShiftDataStatus';
import { useShiftData } from '../hooks/ShiftDataProvider';
import { useShiftActions } from '../hooks/useShiftActions';
import { useExpandedShifts } from '../hooks/useExpandedShifts';
import { useTheme } from '../theme/ThemeProvider';
import type { AppUser, Role } from '../types';

export default function ShiftBoard({ user, role }: { user: AppUser; role: Role }) {
  const { colors } = useTheme();
  const { shifts, applications, error: loadError } = useShiftData();
  const { busy, busyKey, decisionInProgress, error, apply, decide, withdraw, cancel } = useShiftActions(user);
  const { expandedIds, toggle } = useExpandedShifts();

  return (
    <FlatList
      style={styles.list}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      data={!loadError && shifts && applications ? shifts : []}
      keyExtractor={(shift) => shift.id}
      extraData={expandedIds}
      ListHeaderComponent={(
        <View style={styles.section}>
          <ShiftDataStatus />
          {error ? <Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text> : null}
          <Text style={[styles.heading, { color: colors.text }]}>Shifts</Text>
        </View>
      )}
      ListEmptyComponent={!loadError && shifts && applications
        ? <Text style={{ color: colors.muted }}>No shifts yet.</Text> : undefined}
      renderItem={({ item: shift }) => (
        <ShiftCard shift={shift} applications={applications ?? []} user={user} role={role}
          busy={busy} loading={busyKey === shift.id} decisionInProgress={decisionInProgress}
          expanded={expandedIds.has(shift.id)} onToggleApplicants={toggle}
          applicationsReady={!!applications} onApply={apply} onDecide={decide}
          onWithdraw={withdraw} onCancel={cancel} />
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  content: { paddingBottom: 24, gap: 12 },
  section: { gap: 14 },
  heading: { fontSize: 19, fontWeight: '700' },
});
