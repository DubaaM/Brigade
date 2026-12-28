import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Timestamp } from 'firebase/firestore';
import { useCallback, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import AppButton from '../components/AppButton';
import AppInput from '../components/AppInput';
import GlassCard from '../components/GlassCard';
import ScreenBackground from '../components/ScreenBackground';
import { useSession } from '../hooks/AuthProvider';
import { useShiftData } from '../hooks/ShiftDataProvider';
import { useShiftActions } from '../hooks/useShiftActions';
import { createShift, editShift } from '../services/shifts';
import { useTheme } from '../theme/ThemeProvider';
import type { AppUser, Shift, ShiftType } from '../types';
import { dateKey, formatDate, hasValidTimeRange, isCalendarDate, isCalendarTime, shiftLabel } from '../utils/calendar';
import ShiftDataStatus from '../components/ShiftDataStatus';
import { bratislavaInstant, bratislavaParts, nextDate } from '../utils/bratislava';

type PickerField = 'date' | 'start' | 'end';
const presets: { type: ShiftType; start: string; end: string }[] = [
  { type: 'morning', start: '06:00', end: '14:00' },
  { type: 'afternoon', start: '14:00', end: '22:00' },
  { type: 'night', start: '22:00', end: '06:00' },
];

function localDate(value: string): Date {
  return bratislavaInstant(value, '12:00');
}

function timeDate(value: string): Date {
  return bratislavaInstant('2027-01-15', value);
}

function AddShiftForm({ user, initialDate, shift }: { user: AppUser; initialDate: string; shift?: Shift }) {
  const { colors, scheme } = useTheme();
  const { busy, error, perform } = useShiftActions(user);
  const [date, setDate] = useState(initialDate);
  const [type, setType] = useState<ShiftType | null>(shift?.shiftType ?? null);
  const [start, setStart] = useState(shift?.start ?? '');
  const [end, setEnd] = useState(shift?.end ?? '');
  const [capacity, setCapacity] = useState(shift ? String(shift.capacity) : '');
  const [picker, setPicker] = useState<{ field: PickerField; value: Date } | null>(null);
  const [pickerError, setPickerError] = useState('');

  useFocusEffect(useCallback(() => {
    if (!shift) setDate(initialDate);
  }, [initialDate, shift]));

  const scheduleLocked = !!shift && (!Number.isSafeInteger(shift.acceptedCount) || shift.acceptedCount !== 0);

  const applyPicker = (field: PickerField, value: Date) => {
    if (field === 'date') setDate(dateKey(value));
    else if (field === 'start') setStart(bratislavaParts(value).time);
    else setEnd(bratislavaParts(value).time);
  };

  const openPicker = (field: PickerField) => {
    setPickerError('');
    const value = field === 'date' ? localDate(date) : timeDate(field === 'start' ? start : end);
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value,
        mode: field === 'date' ? 'date' : 'time',
        is24Hour: true,
        timeZoneName: 'Europe/Bratislava',
        ...(field === 'date' ? { minimumDate: bratislavaInstant(dateKey(new Date()), '00:00') } : {}),
        onValueChange: (_event, selected) => applyPicker(field, selected),
        onError: (e) => setPickerError(`Could not open picker: ${e.message}`),
      });
    } else {
      setPicker({ field, value });
    }
  };

  const save = () => perform(async () => {
    if (shift && shift.date < dateKey(new Date())) throw new Error('Past shifts are read-only.');
    const count = Number(capacity);
    if (!/^\d+$/.test(capacity.trim()) || !Number.isSafeInteger(count) || count < 1) {
      throw new Error('Enter a positive whole-number capacity.');
    }
    if (shift && (!Number.isSafeInteger(shift.acceptedCount) || shift.acceptedCount < 0)) {
      throw new Error('This shift needs its capacity data updated by an administrator.');
    }
    if (shift && count < shift.acceptedCount) throw new Error('Capacity cannot be below the accepted count.');
    const changedSchedule = !shift || date !== shift.date || start !== shift.start ||
      end !== shift.end || (type ?? undefined) !== shift.shiftType;
    if (scheduleLocked && changedSchedule) {
      throw new Error('A worker has been accepted. Date, type, and times can no longer be changed.');
    }
    if (changedSchedule) {
      if (!type) throw new Error('Choose a shift type.');
      if (!isCalendarDate(date) || date < dateKey(new Date())) throw new Error('Choose today or a future date.');
      if (!hasValidTimeRange({ date, start, end, shiftType: type })) {
        throw new Error(type === 'night'
          ? 'Night shifts must end the next day and last no longer than 24 hours.'
          : 'The end time must be after the start time.');
      }
      const startAt = Timestamp.fromDate(bratislavaInstant(date, start));
      const endAt = Timestamp.fromDate(bratislavaInstant(type === 'night' ? nextDate(date) : date, end));
      if (startAt.toMillis() <= Date.now()) throw new Error('The shift start time must be in the future.');
      if (endAt.toMillis() <= startAt.toMillis()) throw new Error('The end time must be after the start time.');
      if (shift) {
        await editShift(shift.id, { capacity: count, date, start, end, shiftType: type, startAt, endAt });
      } else {
        await createShift({ shiftType: type, date, start, end, capacity: count, companyId: user.uid, startAt, endAt });
      }
    } else if (shift) {
      await editShift(shift.id, { capacity: count });
    }
    setType(null);
    setStart('');
    setEnd('');
    setCapacity('');
    router.navigate({ pathname: '/(tabs)/day', params: { date } });
  });

  return (
    <ScreenBackground includeBottom={false}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppButton title="Back to calendar" variant="secondary"
          onPress={() => router.navigate('/(tabs)/calendar')} />
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
          {shift ? 'Edit shift' : 'Add shift'}
        </Text>
        <GlassCard>
          {scheduleLocked && <Text style={{ color: colors.muted }}>
            Date, type, and times are locked after a worker is accepted.
          </Text>}
          <Text style={[styles.label, { color: colors.text }]}>Date</Text>
          <View style={styles.dateRow}>
            <View style={[styles.dateChip, { backgroundColor: colors.badge, borderColor: colors.border }]}>
              <Text style={{ color: colors.text }}>{formatDate(date)}</Text>
            </View>
            <AppButton title="Change date" variant="text" disabled={scheduleLocked} onPress={() => openPicker('date')} />
          </View>
          <Text style={[styles.label, { color: colors.text }]}>Shift type</Text>
          <View accessibilityRole="radiogroup" style={styles.choices}>
            {presets.map((preset) => {
              const selected = type === preset.type;
              const details = shiftLabel({ shiftType: preset.type });
              return (
                <Pressable key={preset.type} accessibilityRole="radio"
                  accessibilityState={{ checked: selected, disabled: scheduleLocked }} disabled={scheduleLocked}
                  onPress={() => {
                    setType(preset.type);
                    setStart(preset.start);
                    setEnd(preset.end);
                  }}
                  style={[styles.choice, {
                    borderColor: selected ? colors.accent : colors.border,
                    backgroundColor: selected ? colors.accentSurface : colors.surface,
                  }]}>
                  <Text style={[styles.choiceText, { color: selected ? colors.accent : colors.text }]}>
                    {details.icon} {details.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.timeRow}>
            {(['start', 'end'] as const).map((field) => (
              <View key={field} style={styles.timeField}>
                <Text style={[styles.label, { color: colors.text }]}>
                  {field === 'start' ? 'Start' : 'End'}{field === 'end' && type === 'night' ? ' (+1 day)' : ''}
                </Text>
                <AppButton title={(field === 'start' ? start : end) || 'Select type'}
                  variant="secondary" accessibilityLabel={`Change ${field} time`}
                  disabled={scheduleLocked || !type || !isCalendarTime(field === 'start' ? start : end)}
                  onPress={() => openPicker(field)} />
              </View>
            ))}
          </View>
          <AppInput label="Capacity" placeholder="Number of places" value={capacity}
            onChangeText={setCapacity} keyboardType="number-pad" />
          {pickerError ? <Text accessibilityRole="alert" style={{ color: colors.error }}>{pickerError}</Text> : null}
          {error ? <Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text> : null}
          <AppButton title={shift ? 'Save changes' : 'Create shift'} disabled={busy} loading={busy} onPress={save} />
        </GlassCard>
        <AppButton title="View shifts for this day" variant="text" onPress={() =>
          router.navigate({ pathname: '/(tabs)/day', params: { date } })} />
      </ScrollView>
      {Platform.OS === 'ios' && picker && (
        <Modal transparent animationType="slide" onRequestClose={() => setPicker(null)}>
          <View style={styles.modalBackground}>
            <View style={[styles.modalContent, { backgroundColor: colors.input }]}>
              <DateTimePicker value={picker.value} mode={picker.field === 'date' ? 'date' : 'time'}
                display="spinner" themeVariant={scheme} locale="en_US" timeZoneName="Europe/Bratislava"
                {...(picker.field === 'date' ? { minimumDate: bratislavaInstant(dateKey(new Date()), '00:00') } : {})}
                onValueChange={(_event, value) => setPicker({ ...picker, value })} />
              <View style={styles.modalActions}>
                <AppButton title="Cancel" variant="secondary" style={styles.modalButton}
                  onPress={() => setPicker(null)} />
                <AppButton title="Done" style={styles.modalButton} onPress={() => {
                  applyPicker(picker.field, picker.value);
                  setPicker(null);
                }} />
              </View>
            </View>
          </View>
        </Modal>
      )}
    </ScreenBackground>
  );
}

export default function AddShiftScreen() {
  const { date, id } = useLocalSearchParams<{ date?: string; id?: string }>();
  const session = useSession();
  const { shifts, error } = useShiftData();
  const { colors } = useTheme();
  if (session.status !== 'ready') return null;
  const editing = id !== undefined;
  const shift = editing ? shifts?.find((item) => item.id === id) : undefined;
  if (editing && (error || !shifts)) {
    return <ScreenBackground includeBottom={false}><View style={styles.content}><ShiftDataStatus /></View></ScreenBackground>;
  }
  const past = isCalendarDate(shift?.date ?? date) && (shift?.date ?? date ?? '') < dateKey(new Date());
  if (session.role !== 'company' || past || (date !== undefined && !isCalendarDate(date)) ||
    (editing && (!shift || shift.companyId !== session.user.uid || shift.cancelled || !isCalendarDate(shift.date)))) {
    return (
      <ScreenBackground includeBottom={false}>
        <View style={styles.content}>
          <Text accessibilityRole="alert" style={{ color: colors.error }}>
            {session.role !== 'company' ? 'Only companies can manage shifts.' : past ? 'Past shifts are read-only.' :
              editing ? 'This shift cannot be edited. Check its owner, status, and date.' :
                'Select a valid date on the calendar.'}
          </Text>
          <AppButton title="Back to calendar" variant="secondary"
            onPress={() => router.navigate('/(tabs)/calendar')} />
        </View>
      </ScreenBackground>
    );
  }
  return <AddShiftForm key={shift?.id ?? 'new'} user={session.user}
    initialDate={shift?.date ?? date ?? dateKey(new Date())} shift={shift} />;
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 28, gap: 16 },
  title: { fontSize: 26, fontWeight: '700' },
  label: { fontSize: 14, fontWeight: '700' },
  dateRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  dateChip: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { flexGrow: 1, minHeight: 48, borderWidth: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  choiceText: { fontSize: 13, fontWeight: '700' },
  timeRow: { flexDirection: 'row', gap: 12 },
  timeField: { flex: 1, gap: 8 },
  modalBackground: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  modalContent: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, gap: 12 },
  modalActions: { flexDirection: 'row', gap: 12 },
  modalButton: { flex: 1 },
});
