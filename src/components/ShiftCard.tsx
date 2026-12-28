import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import type { DecisionInProgress } from '../hooks/useShiftActions';
import { useTheme } from '../theme/ThemeProvider';
import type { Application, AppUser, Role, Shift } from '../types';
import { dateKey, hasValidTimeRange, isCalendarDate, shiftLabel } from '../utils/calendar';
import AppButton from './AppButton';
import ApplicantRow from './ApplicantRow';
import GlassCard from './GlassCard';
import StatusBadge from './StatusBadge';

type Props = {
  shift: Shift;
  applications: Application[];
  user: AppUser;
  role: Role;
  busy: boolean;
  loading?: boolean;
  decisionInProgress: DecisionInProgress | null;
  expanded: boolean;
  onToggleApplicants: (id: string) => void;
  applicationsReady: boolean;
  onApply: (shift: Shift) => void;
  onDecide: (application: Application, decision: 'accepted' | 'rejected') => void;
  onWithdraw: (application: Application) => void;
  onCancel: (shift: Shift) => void;
  detailed?: boolean;
};

export default function ShiftCard({
  shift, applications, user, role, busy, loading = false, decisionInProgress, expanded, onToggleApplicants,
  applicationsReady, onApply, onDecide, onWithdraw, onCancel, detailed = false,
}: Props) {
  const { colors } = useTheme();
  const [now, setNow] = useState(() => Date.now());
  const startMillis = shift.startAt && typeof shift.startAt.toMillis === 'function'
    ? shift.startAt.toMillis() : null;
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    const remaining = startMillis === null ? 0 : startMillis - Date.now();
    const boundary = remaining > 0 && remaining <= 2147483647
      ? setTimeout(() => setNow(Date.now()), remaining) : null;
    return () => {
      clearInterval(timer);
      if (boundary) clearTimeout(boundary);
    };
  }, [startMillis]);
  const shiftApplications = applications.filter((application) => application.shiftId === shift.id);
  const ownApplication = role === 'worker' ? shiftApplications[0] : undefined;
  const validCount = Number.isSafeInteger(shift.acceptedCount) && shift.acceptedCount >= 0 &&
    Number.isSafeInteger(shift.capacity) && shift.capacity > 0 && shift.acceptedCount <= shift.capacity;
  const type = shiftLabel(shift);
  const icon = shift.shiftType === 'morning' ? 'sunny-outline'
    : shift.shiftType === 'afternoon' ? 'partly-sunny-outline'
      : shift.shiftType === 'night' ? 'moon-outline' : 'calendar-outline';
  const pendingCount = shiftApplications.filter((application) => application.status === 'pending').length;
  const pastDay = isCalendarDate(shift.date) && shift.date < dateKey(new Date(now));
  const hasTimestamp = startMillis !== null && !!shift.endAt && typeof shift.endAt.toMillis === 'function';
  const started = startMillis !== null && startMillis <= now;
  const full = validCount && shift.acceptedCount >= shift.capacity;
  const openEdit = () => router.push({ pathname: '/(tabs)/add-shift', params: { id: shift.id } });

  if (role === 'company') {
    const owner = shift.companyId === user.uid;
    const canManage = owner && !shift.cancelled && !pastDay;
    const status = shift.cancelled ? 'cancelled' : !validCount ? 'unavailable' : full ? 'full' : 'open';
    const locked = !Number.isSafeInteger(shift.acceptedCount) || shift.acceptedCount !== 0;
    return (
      <GlassCard>
        <View style={styles.companyHeader}>
          <Pressable cssInterop={false} disabled={!canManage || busy} accessibilityRole={canManage ? 'button' : undefined}
            accessibilityLabel={canManage ? `Edit ${type.label} shift on ${shift.date}` : undefined}
            onPress={(event) => { event.stopPropagation(); openEdit(); }}
            style={({ pressed }) => [styles.companyTitle, pressed && styles.pressed]}>
            <View style={styles.typeRow}>
              <Ionicons name={icon} size={22} color={colors.accent} />
              <Text numberOfLines={1} style={[styles.heading, styles.growing,
                { color: shift.cancelled ? colors.muted : colors.text }]}>{type.label}</Text>
            </View>
            <Text style={[styles.detail, { color: colors.muted }]}>
              {shift.date} | {shift.start} - {shift.end}{shift.shiftType === 'night' ? ' (+1 day)' : ''}
            </Text>
          </Pressable>
          {canManage && (
            <View style={styles.headerActions}>
              <AppButton title="Edit shift" icon="pencil-outline" iconOnly variant="secondary" disabled={busy} onPress={openEdit} />
              <AppButton title="Cancel shift" icon="close" iconOnly variant="reject" disabled={busy}
                loading={loading && !decisionInProgress} onPress={() =>
                  Alert.alert('Cancel this shift?', 'Applicants can still see the cancelled shift.', [
                    { text: 'Keep shift', style: 'cancel' },
                    { text: 'Cancel shift', style: 'destructive', onPress: () => onCancel(shift) },
                  ])} />
            </View>
          )}
        </View>
        <Pressable cssInterop={false} disabled={!canManage || busy} accessibilityRole={canManage ? 'button' : undefined}
          accessibilityLabel={canManage ? 'Edit shift' : undefined}
          onPress={(event) => { event.stopPropagation(); openEdit(); }}
          style={({ pressed }) => [styles.details, pressed && styles.pressed]}>
          <StatusBadge status={status} />
          <Text style={[styles.detail, { color: colors.muted }]}>
            {validCount ? `${shift.acceptedCount} / ${shift.capacity} filled` : 'Capacity data needs updating'}
            {` · ${pendingCount} pending`}
          </Text>
          {validCount && (
            <View accessible accessibilityLabel={`${shift.acceptedCount} of ${shift.capacity} places filled`}
              style={[styles.progress, { backgroundColor: colors.badge }]}>
              <View style={[styles.progressFill, { backgroundColor: colors.accent,
                width: `${Math.min(100, shift.acceptedCount / shift.capacity * 100)}%` }]} />
            </View>
          )}
          {!hasValidTimeRange(shift) && (
            <Text style={[styles.detail, { color: colors.error }]}>Time range needs updating.</Text>
          )}
          {pastDay && <Text style={[styles.detail, { color: colors.muted }]}>Past shift · Read-only</Text>}
          {locked && canManage && (
            <Text style={[styles.detail, { color: colors.muted }]}>
              Date, type and times are locked after a worker is accepted. Capacity cannot be below the accepted count.
            </Text>
          )}
        </Pressable>
        {owner && expanded && (
          <View style={styles.section}>
            {shiftApplications.length === 0 && <Text style={{ color: colors.muted }}>No applicants yet.</Text>}
            {shiftApplications.map((application) => (
              <ApplicantRow key={application.id} application={application} canDecide={!shift.cancelled && !pastDay}
                canAccept={validCount && !full} full={full} busy={busy} decisionInProgress={decisionInProgress}
                onDecide={onDecide} />
            ))}
          </View>
        )}
        {owner && <AppButton title={expanded ? 'Hide applicants' : `Show applicants (${shiftApplications.length})`}
          expanded={expanded} onPress={() => onToggleApplicants(shift.id)} />}
      </GlassCard>
    );
  }

  const reason = pastDay || started ? 'Shift started' : shift.cancelled ? 'Cancelled'
    : ownApplication?.status === 'accepted' ? 'Accepted'
      : ownApplication?.status === 'rejected' ? 'Rejected'
        : !hasTimestamp || !validCount || !hasValidTimeRange(shift) ? 'Schedule needs updating'
          : full ? 'Full' : null;
  const canWithdraw = ownApplication?.status === 'pending' && !pastDay;
  return (
    <GlassCard>
      <View style={styles.details}>
        <View style={styles.typeRow}>
          <Ionicons name={icon} size={22} color={colors.accent} />
          <Text style={[styles.heading, { color: colors.text }]}>{type.label}</Text>
        </View>
        <Text style={[styles.detail, { color: colors.muted }]}>
          {shift.date} | {shift.start} - {shift.end}{shift.shiftType === 'night' ? ' (+1 day)' : ''}
        </Text>
        <Text style={[styles.detail, { color: colors.muted }]}>
          {validCount ? `${shift.capacity - shift.acceptedCount} free places` : 'Capacity data needs updating'}
        </Text>
        {!hasValidTimeRange(shift) && (
          <Text style={[styles.detail, { color: colors.error }]}>Time range needs updating.</Text>
        )}
      </View>
      {shift.cancelled && <StatusBadge status="cancelled" />}
      <View style={styles.section}>
        {(ownApplication || !shift.cancelled) && <StatusBadge status={ownApplication?.status ??
          (pastDay || started ? 'started' : full ? 'full'
            : !hasTimestamp || !validCount || !hasValidTimeRange(shift) ? 'unavailable' : 'open')} />}
        {canWithdraw ? (
          <AppButton title="Withdraw" icon="arrow-undo-outline" variant="secondary" disabled={busy} loading={loading}
            onPress={() => Alert.alert('Withdraw application?', 'You can apply again unless the shift is cancelled.', [
              { text: 'Keep application', style: 'cancel' },
              { text: 'Withdraw', style: 'destructive', onPress: () => onWithdraw(ownApplication) },
            ])} />
        ) : (
          <AppButton title={reason ?? 'Apply'} icon="checkmark-circle-outline"
            disabled={busy || !applicationsReady || !!reason || !!ownApplication}
            loading={loading} onPress={() => onApply(shift)} />
        )}
        {!detailed && <AppButton title="Details" icon="information-circle-outline" variant="secondary" onPress={() =>
          router.push({ pathname: '/(tabs)/shift-details', params: { id: shift.id } })} />}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  details: { gap: 8 },
  companyHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  companyTitle: { flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'center', gap: 5 },
  headerActions: { flexDirection: 'row', alignSelf: 'flex-start', flexShrink: 0, marginLeft: 'auto', gap: 12 },
  typeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  growing: { flexShrink: 1 },
  heading: { fontSize: 19, fontWeight: '700' },
  detail: { fontSize: 14, lineHeight: 20 },
  section: { gap: 10 },
  progress: { height: 6, borderRadius: 3, overflow: 'hidden', marginTop: 4 },
  progressFill: { height: '100%', borderRadius: 3 },
  pressed: { opacity: 0.75 },
});
