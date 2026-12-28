import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import AppButton from '../components/AppButton';
import GlassCard from '../components/GlassCard';
import MonthCalendar from '../components/MonthCalendar';
import ScreenBackground from '../components/ScreenBackground';
import ShiftDataStatus from '../components/ShiftDataStatus';
import ShiftList from '../components/ShiftList';
import { useSession } from '../hooks/AuthProvider';
import { useShiftData } from '../hooks/ShiftDataProvider';
import { useTheme } from '../theme/ThemeProvider';
import type { AppUser, Role } from '../types';
import { calendarSummaries, dateKey, formatDate, isCalendarDate, relevantShifts, sortShifts } from '../utils/calendar';

function CalendarContent({ user, role }: { user: AppUser; role: Role }) {
  const { colors } = useTheme();
  const { shifts, applications, error } = useShiftData();
  const [selected, setSelected] = useState(() => dateKey(new Date()));
  const [now, setNow] = useState(() => Date.now());
  const today = dateKey(new Date(now));
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const summaries = useMemo(
    () => calendarSummaries(shifts ?? [], applications ?? [], role, user.uid, new Date(now)),
    [shifts, applications, role, user.uid, now],
  );
  const invalidCount = relevantShifts(shifts ?? [], role, user.uid)
    .filter((shift) => !isCalendarDate(shift.date)).length;

  const header = (
    <>
      <View style={styles.header}>
        <Text className="text-xs font-bold" style={{ color: colors.accent }}>BRIGADE</Text>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Calendar</Text>
        <Text style={{ color: colors.muted }}>
          {role === 'company' ? 'Select a day to add or review shifts.' : 'Select a day to see its shifts.'}
        </Text>
      </View>
      <ShiftDataStatus />
      {!error && shifts && applications && (
        <>
          <MonthCalendar role={role} summaries={summaries} selected={selected} onSelect={setSelected} />
          {invalidCount > 0 && (
            <GlassCard>
              <Text style={{ color: colors.error }}>
                {invalidCount} {invalidCount === 1 ? 'shift has' : 'shifts have'} a date that cannot be shown on the calendar.
              </Text>
              <Text style={{ color: colors.muted }}>Open all shifts to view them.</Text>
            </GlassCard>
          )}
        </>
      )}
      <AppButton title="View all shifts"
        variant="text" onPress={() => router.push('/(tabs)/all-shifts')} />
      <Text accessibilityRole="header" style={[styles.dayTitle, { color: colors.text }]}>{formatDate(selected)}</Text>
      {selected < today && <Text style={{ color: colors.muted }}>Past day · Read-only history</Text>}
      {role === 'company' && selected >= today && (
        <AppButton title="Add shift" onPress={() =>
          router.push({ pathname: '/(tabs)/add-shift', params: { date: selected } })} />
      )}
    </>
  );
  return !error && shifts && applications ? (
    <ShiftList header={header} emptyText="No shifts on this day." user={user} role={role}
      applications={applications}
      shifts={sortShifts(relevantShifts(shifts, role, user.uid).filter((shift) => shift.date === selected))} />
  ) : (
    <ScrollView contentContainerStyle={styles.content}>{header}</ScrollView>
  );
}

export default function CalendarScreen() {
  const session = useSession();
  if (session.status !== 'ready') return null;
  return (
    <ScreenBackground includeBottom={false}>
      <CalendarContent user={session.user} role={session.role} />
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 28, gap: 16 },
  header: { gap: 5, paddingHorizontal: 4 },
  title: { fontSize: 26, fontWeight: '700' },
  dayTitle: { fontSize: 20, fontWeight: '700' },
});
