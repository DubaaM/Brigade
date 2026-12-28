import { StyleSheet, Text, View } from 'react-native';
import type { DecisionInProgress } from '../hooks/useShiftActions';
import { useTheme } from '../theme/ThemeProvider';
import type { Application } from '../types';
import AppButton from './AppButton';
import StatusBadge from './StatusBadge';

export default function ApplicantRow({
  application, canDecide, canAccept, full, busy, decisionInProgress, onDecide,
}: {
  application: Application;
  canDecide: boolean;
  canAccept: boolean;
  full: boolean;
  busy: boolean;
  decisionInProgress: DecisionInProgress | null;
  onDecide: (application: Application, decision: 'accepted' | 'rejected') => void;
}) {
  const { colors } = useTheme();
  const reason = full ? 'Shift is full.' : 'Capacity data needs updating.';
  return (
    <View style={[styles.row, { borderTopColor: colors.border }]}>
      <View style={styles.info}>
        <Text numberOfLines={1} ellipsizeMode="tail" accessibilityLabel={`Applicant ${application.workerEmail}`}
          style={[styles.email, { color: colors.text }]}>{application.workerEmail}</Text>
        <StatusBadge status={application.status} />
      </View>
      {application.status === 'pending' && canDecide && (
        <View style={styles.controls}>
          {!canAccept && <Text style={[styles.reason, { color: colors.muted }]}>{reason}</Text>}
          <View style={styles.actions}>
            <AppButton title="Accept" accessibilityLabel={`Accept application from ${application.workerEmail}`}
              icon="checkmark" variant="accept" style={styles.action}
              accessibilityHint={!canAccept ? reason : undefined} disabled={busy || !canAccept}
              loading={decisionInProgress?.applicationId === application.id && decisionInProgress.decision === 'accepted'}
              onPress={() => onDecide(application, 'accepted')} />
            <AppButton title="Reject" accessibilityLabel={`Reject application from ${application.workerEmail}`}
              icon="close" variant="reject" style={styles.action} disabled={busy}
              loading={decisionInProgress?.applicationId === application.id && decisionInProgress.decision === 'rejected'}
              onPress={() => onDecide(application, 'rejected')} />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8, paddingTop: 12, borderTopWidth: 1 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  email: { flex: 1, minWidth: 0, fontSize: 14, fontWeight: '600' },
  controls: { gap: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { flex: 1, minWidth: 100, minHeight: 56 },
  reason: { fontSize: 13, lineHeight: 18 },
});
