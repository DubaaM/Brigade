import { SectionList, StyleSheet, Text, View } from 'react-native';
import type { ReactNode } from 'react';
import { useShiftActions } from '../hooks/useShiftActions';
import { useExpandedShifts } from '../hooks/useExpandedShifts';
import { useTheme } from '../theme/ThemeProvider';
import type { Application, AppUser, Role, Shift } from '../types';
import ShiftCard from './ShiftCard';

export default function ShiftList({ shifts, unscheduled = [], applications, user, role, header, emptyText }: {
  shifts: Shift[]; applications: Application[]; user: AppUser; role: Role;
  unscheduled?: Shift[]; header?: ReactNode; emptyText: string;
}) {
  const { colors } = useTheme();
  const { busy, busyKey, decisionInProgress, error, apply, decide, withdraw, cancel } = useShiftActions(user);
  const { expandedIds, toggle } = useExpandedShifts();
  return (
    <SectionList
      sections={[
        { title: '', data: shifts },
        { title: 'Dates need updating', data: unscheduled },
      ].filter((section) => section.data.length > 0)}
      keyExtractor={(shift) => shift.id}
      extraData={expandedIds}
      contentContainerStyle={styles.content}
      ListHeaderComponent={(
        <View style={styles.header}>
          {header}
          {error ? <Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text> : null}
        </View>
      )}
      ListEmptyComponent={<Text style={{ color: colors.muted }}>{emptyText}</Text>}
      stickySectionHeadersEnabled={false}
      renderSectionHeader={({ section }) => section.title ? (
        <View style={styles.header}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{section.title}</Text>
          <Text style={{ color: colors.muted }}>
            These shifts need a valid date before they can appear on the calendar.
          </Text>
        </View>
      ) : null}
      renderItem={({ item }) => (
        <ShiftCard shift={item} applications={applications} user={user} role={role}
          busy={busy} loading={busyKey === item.id} decisionInProgress={decisionInProgress}
          expanded={expandedIds.has(item.id)} onToggleApplicants={toggle} applicationsReady onApply={apply} onDecide={decide}
          onWithdraw={withdraw} onCancel={cancel} />
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 28, gap: 12 },
  header: { gap: 14 },
  sectionTitle: { fontSize: 17, fontWeight: '700' },
});
