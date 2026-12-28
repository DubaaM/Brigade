import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import type { ApplicationStatus } from '../types';

type Status = ApplicationStatus | 'open' | 'cancelled' | 'started' | 'full' | 'unavailable';

const statusDetails: Record<Status, { label: string; icon: string }> = {
  open: { label: 'Open', icon: '○' },
  cancelled: { label: 'Cancelled', icon: '⊘' },
  started: { label: 'Shift started', icon: '◷' },
  full: { label: 'Full', icon: '−' },
  unavailable: { label: 'Unavailable', icon: '!' },
  pending: { label: 'Pending', icon: '◷' },
  accepted: { label: 'Accepted', icon: '✓' },
  rejected: { label: 'Rejected', icon: '×' },
};

export default function StatusBadge({ status }: { status: Status }) {
  const { colors } = useTheme();
  const details = statusDetails[status];
  const success = status === 'accepted';
  const destructive = status === 'cancelled' || status === 'rejected';
  const color = success ? colors.success : destructive ? colors.destructive : colors.text;
  const backgroundColor = success ? colors.successSurface : destructive ? colors.destructiveSurface : colors.badge;
  const borderColor = success ? colors.successBorder : destructive ? colors.destructiveBorder : colors.border;
  return (
    <View
      accessible
      accessibilityLabel={status === 'started' ? details.label :
        `${status === 'pending' || status === 'accepted' || status === 'rejected' ? 'Application' : 'Shift'} ${details.label}`}
      style={[styles.badge, { backgroundColor, borderColor }]}>
      <Text style={[styles.icon, { color }]}>{details.icon}</Text>
      <Text style={[styles.label, { color }]}>{details.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5 },
  icon: { fontSize: 16, fontWeight: '700', lineHeight: 19 },
  label: { fontSize: 12, fontWeight: '700' },
});
