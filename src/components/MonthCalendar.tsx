import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import type { Role } from '../types';
import { calendarDays, dateKey, formatDate } from '../utils/calendar';
import type { DaySummary } from '../utils/calendar';
import AppButton from './AppButton';

const weekdays = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function MonthCalendar({ summaries, role, selected, onSelect }: {
  summaries: Record<string, DaySummary>; role: Role; selected: string; onSelect: (date: string) => void;
}) {
  const { colors } = useTheme();
  const [month, setMonth] = useState(() => {
    const [year, month] = selected.split('-').map(Number);
    return new Date(year, month - 1, 1, 12);
  });
  const days = useMemo(() => calendarDays(month.getFullYear(), month.getMonth()), [month]);
  const today = dateKey(new Date());
  const monthLabel = month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const moveMonth = (amount: number) => {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1, 12));
  };

  return (
    <View style={[styles.calendar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.monthHeader}>
        <AppButton title="Previous month" variant="text" icon="chevron-back" iconOnly
          onPress={() => moveMonth(-1)} />
        <Text accessibilityRole="header" style={[styles.monthTitle, { color: colors.text }]}>{monthLabel}</Text>
        <AppButton title="Next month" variant="text" icon="chevron-forward" iconOnly
          onPress={() => moveMonth(1)} />
      </View>
      <AppButton title="Today" variant="text" onPress={() => {
        const [year, month] = today.split('-').map(Number);
        setMonth(new Date(year, month - 1, 1, 12));
        onSelect(today);
      }} style={styles.todayButton} />
      <View style={styles.grid}>
        {weekdays.map((day, index) => (
          <View key={`weekday-${index}`} style={styles.weekday}>
            <Text style={[styles.weekdayText, { color: colors.muted }]}>{day}</Text>
          </View>
        ))}
        {days.map((day, index) => {
          if (!day) return <View key={`empty-${index}`} style={styles.cell} />;
          const summary = summaries[day];
          const details = role === 'company'
            ? summary ? `${summary.shiftCount} shifts, ${summary.pendingCount} pending applicants` : 'No shifts'
            : summary
              ? [summary.open && 'open shifts', summary.applied && 'applied', summary.accepted && 'accepted',
                summary.cancelled && 'cancelled shifts']
                .filter(Boolean).join(', ') || 'No open shifts'
              : 'No shifts';
          return (
            <View key={day} style={styles.cell}>
              <Pressable accessibilityRole="button" accessibilityLabel={`${formatDate(day)}. ${details}`}
                accessibilityState={{ selected: day === selected }}
                onPress={() => onSelect(day)}
                className={day === today ? 'border-brand' : undefined}
                style={[styles.day, day === selected && day !== today && { backgroundColor: colors.accentSurface },
                  day === today && { borderWidth: 2 }]}>
                <Text style={[styles.dayText, day === selected && styles.selectedDayText,
                  { color: day < today ? colors.muted : colors.text }]}>{Number(day.slice(-2))}</Text>
                <View style={styles.markers}>
                  {role === 'company' && summary && (
                    <>
                      <View style={[styles.dot, { backgroundColor: colors.accent }]} />
                      {summary.pendingCount > 0 && (
                        <Text style={[styles.count, { color: colors.accent }]}>{summary.pendingCount}</Text>
                      )}
                    </>
                  )}
                  {role === 'worker' && summary?.open && (
                    <View style={[styles.dot, { borderWidth: 1.5, borderColor: colors.accent }]} />
                  )}
                  {role === 'worker' && summary?.applied && (
                    <View style={[styles.dot, { backgroundColor: colors.accent }]} />
                  )}
                  {role === 'worker' && summary?.accepted && (
                    <View style={[styles.dot, styles.acceptedDot, { borderColor: colors.accent }]}>
                      <View style={[styles.dotCenter, { backgroundColor: colors.accent }]} />
                    </View>
                  )}
                  {role === 'worker' && summary?.cancelled && (
                    <Text style={[styles.count, { color: colors.muted }]}>×</Text>
                  )}
                </View>
              </Pressable>
            </View>
          );
        })}
      </View>
      <Text style={[styles.legend, { color: colors.muted }]}>
        {role === 'worker' ? '○ Open    ● Applied    ⊙ Accepted    × Cancelled' : '● Shifts    Number = pending applicants'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  calendar: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 8 },
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthTitle: { fontSize: 18, fontWeight: '700' },
  todayButton: { alignSelf: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: '14.2857%', height: 28, alignItems: 'center', justifyContent: 'center' },
  weekdayText: { fontSize: 12, fontWeight: '700' },
  cell: { width: '14.2857%', height: 54 },
  day: { flex: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center', gap: 4 },
  dayText: { fontSize: 15, fontWeight: '600' },
  selectedDayText: { textDecorationLine: 'underline' },
  markers: { minHeight: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  acceptedDot: { borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dotCenter: { width: 3, height: 3, borderRadius: 2 },
  count: { fontSize: 10, fontWeight: '700' },
  legend: { fontSize: 12, lineHeight: 18, textAlign: 'center', paddingVertical: 8 },
});
