import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import AppButton from '../components/AppButton';
import ScreenBackground from '../components/ScreenBackground';
import ShiftDataStatus from '../components/ShiftDataStatus';
import ShiftList from '../components/ShiftList';
import { useSession } from '../hooks/AuthProvider';
import { useShiftData } from '../hooks/ShiftDataProvider';
import { useTheme } from '../theme/ThemeProvider';
import { dateKey, formatDate, isCalendarDate, relevantShifts, sortShifts } from '../utils/calendar';

export default function DayScreen() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const session = useSession();
  const { shifts, applications, error } = useShiftData();
  const { colors } = useTheme();
  if (session.status !== 'ready') return null;
  const validDate = isCalendarDate(date);
  const header = (
    <>
      <AppButton title="Back to calendar" variant="secondary"
        onPress={() => router.navigate('/(tabs)/calendar')} />
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
        {validDate ? formatDate(date) : 'Invalid date'}
      </Text>
      {!validDate && <Text accessibilityRole="alert" style={{ color: colors.error }}>Select a valid day on the calendar.</Text>}
      {validDate && date < dateKey(new Date()) && <Text style={{ color: colors.muted }}>Past day · Read-only history</Text>}
      {session.role === 'company' && validDate && date >= dateKey(new Date()) && (
        <AppButton title="Add shift"
          onPress={() => router.push({ pathname: '/(tabs)/add-shift', params: { date } })} />
      )}
    </>
  );
  const dayShifts = validDate && shifts
    ? sortShifts(relevantShifts(shifts, session.role, session.user.uid).filter((shift) => shift.date === date))
    : [];
  return (
    <ScreenBackground includeBottom={false}>
      {!error && shifts && applications && validDate ? (
        <ShiftList shifts={dayShifts} applications={applications} user={session.user} role={session.role}
          header={header} emptyText="No shifts on this day." />
      ) : (
        <View style={styles.content}>{header}<ShiftDataStatus /></View>
      )}
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 14 },
  title: { fontSize: 24, fontWeight: '700' },
});
