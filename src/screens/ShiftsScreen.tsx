import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import ScreenBackground from '../components/ScreenBackground';
import ShiftDataStatus from '../components/ShiftDataStatus';
import ShiftList from '../components/ShiftList';
import { useSession } from '../hooks/AuthProvider';
import { useShiftData } from '../hooks/ShiftDataProvider';
import { useTheme } from '../theme/ThemeProvider';
import { upcomingShifts } from '../utils/calendar';

export default function ShiftsScreen() {
  const session = useSession();
  const { shifts, applications, error } = useShiftData();
  const { colors } = useTheme();
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []));
  if (session.status !== 'ready') return null;
  const title = session.role === 'worker' ? 'My shifts' : 'Shifts';
  const header = <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{title}</Text>;
  const lists = upcomingShifts(shifts ?? [], applications ?? [], session.role, session.user.uid, now);
  return (
    <ScreenBackground includeBottom={false}>
      {!error && shifts && applications ? (
        <ShiftList shifts={lists.upcoming} unscheduled={lists.unscheduled}
          applications={applications} user={session.user} role={session.role} header={header}
          emptyText={session.role === 'worker' ? 'No upcoming applications yet.' : 'No upcoming shifts yet.'} />
      ) : (
        <View style={styles.content}>{header}<ShiftDataStatus /></View>
      )}
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16 },
  title: { fontSize: 26, fontWeight: '700' },
});
