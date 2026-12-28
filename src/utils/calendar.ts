import type { Application, Role, Shift } from '../types';
import { bratislavaInstant, bratislavaParts, nextDate } from './bratislava.ts';

export type DaySummary = {
  shiftCount: number;
  pendingCount: number;
  open: boolean;
  applied: boolean;
  accepted: boolean;
  cancelled: boolean;
};

export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 100 || month < 1 || month > 12 || day < 1) return false;
  const daysInMonth = new Date(year, month, 0, 12).getDate();
  return day <= daysInMonth;
}

export function isCalendarTime(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export type ShiftTiming = { date: unknown; start: unknown; end: unknown; shiftType?: unknown;
  startAt?: { toMillis(): number }; endAt?: { toMillis(): number } };

export function hasValidTimeRange(shift: ShiftTiming): boolean {
  if (!isCalendarTime(shift.start) || !isCalendarTime(shift.end)) return false;
  if (shift.shiftType !== undefined && shift.shiftType !== 'morning' &&
    shift.shiftType !== 'afternoon' && shift.shiftType !== 'night') return false;
  const night = shift.shiftType === 'night';
  return night ? shift.end <= shift.start : shift.end > shift.start;
}

export function shiftInterval(shift: ShiftTiming): { start: number; end: number } | null {
  if (!isCalendarDate(shift.date) || !isCalendarTime(shift.start) ||
    !isCalendarTime(shift.end) || !hasValidTimeRange(shift)) return null;
  try {
    const start = shift.startAt && typeof shift.startAt.toMillis === 'function'
      ? shift.startAt.toMillis() : bratislavaInstant(shift.date, shift.start).getTime();
    const end = shift.endAt && typeof shift.endAt.toMillis === 'function'
      ? shift.endAt.toMillis() : bratislavaInstant(shift.shiftType === 'night' ? nextDate(shift.date) : shift.date, shift.end).getTime();
    return end > start ? { start: start / 60000, end: end / 60000 } : null;
  } catch {
    return null;
  }
}

export function shiftsOverlap(first: ShiftTiming, second: ShiftTiming): boolean | null {
  const a = shiftInterval(first);
  const b = shiftInterval(second);
  if (!a || !b) return null;
  return a.start < b.end && b.start < a.end;
}

export function shiftLabel(shift: Pick<Shift, 'shiftType' | 'title'>): { label: string; icon: string } {
  if (shift.shiftType === 'morning') return { label: 'Morning', icon: '☀' };
  if (shift.shiftType === 'afternoon') return { label: 'Afternoon', icon: '◐' };
  if (shift.shiftType === 'night') return { label: 'Night', icon: '☾' };
  return { label: shift.title || 'Unknown shift', icon: '•' };
}

export function dateKey(date: Date): string {
  return bratislavaParts(date).date;
}

export function calendarDays(year: number, month: number): (string | null)[] {
  const firstDay = new Date(year, month, 1, 12).getDay();
  const count = new Date(year, month + 1, 0, 12).getDate();
  const cells: (string | null)[] = Array(firstDay).fill(null);
  for (let day = 1; day <= count; day++) {
    cells.push(`${String(year).padStart(4, '0')}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function formatDate(value: string): string {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, 12).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  });
}

export function sortShifts(shifts: Shift[]): Shift[] {
  return [...shifts].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    const aValid = hasValidTimeRange(a);
    const bValid = hasValidTimeRange(b);
    if (aValid !== bValid) return aValid ? -1 : 1;
    return (aValid && bValid ? a.start.localeCompare(b.start) : 0) ||
      shiftLabel(a).label.localeCompare(shiftLabel(b).label);
  });
}

export function relevantShifts(shifts: Shift[], role: Role, userId: string): Shift[] {
  return role === 'company' ? shifts.filter((shift) => shift.companyId === userId) : shifts;
}

export function calendarSummaries(
  shifts: Shift[], applications: Application[], role: Role, userId: string, now = new Date(),
): Record<string, DaySummary> {
  const byShift = new Map<string, Application[]>();
  for (const application of applications) {
    const items = byShift.get(application.shiftId) ?? [];
    items.push(application);
    byShift.set(application.shiftId, items);
  }

  const days: Record<string, DaySummary> = {};
  for (const shift of relevantShifts(shifts, role, userId)) {
    if (!isCalendarDate(shift.date)) continue;
    const summary = days[shift.date] ?? {
      shiftCount: 0, pendingCount: 0, open: false, applied: false, accepted: false, cancelled: false,
    };
    const shiftApplications = byShift.get(shift.id) ?? [];
    summary.shiftCount++;
    if (shift.cancelled) {
      summary.cancelled = true;
    } else if (role === 'company') {
      summary.pendingCount += shiftApplications.filter((application) => application.status === 'pending').length;
    } else {
      const application = shiftApplications[0];
      if (!application && isShiftOpen(shift, now.getTime())) summary.open = true;
      else if (application?.status === 'accepted') summary.accepted = true;
      else if (application) summary.applied = true;
    }
    days[shift.date] = summary;
  }
  return days;
}

export function isShiftOpen(shift: Shift, now: number): boolean {
  return !shift.cancelled && !!shift.startAt && typeof shift.startAt.toMillis === 'function' &&
    !!shift.endAt && typeof shift.endAt.toMillis === 'function' &&
    shift.startAt.toMillis() > now && hasValidTimeRange(shift) &&
    Number.isSafeInteger(shift.acceptedCount) && Number.isSafeInteger(shift.capacity) &&
    shift.acceptedCount >= 0 && shift.capacity > shift.acceptedCount;
}

export function upcomingShifts(
  shifts: Shift[], applications: Application[], role: Role, userId: string, now: Date,
): { upcoming: Shift[]; unscheduled: Shift[] } {
  const appliedIds = new Set(applications.map((application) => application.shiftId));
  const today = dateKey(now);
  const relevant = relevantShifts(shifts, role, userId).filter(
    (shift) => role === 'company' || appliedIds.has(shift.id),
  );
  return {
    upcoming: sortShifts(relevant.filter((shift) => {
      if (!isCalendarDate(shift.date)) return false;
      const end = shiftTimestamp(shift, 'endAt');
      return end !== null ? end > now.getTime() : shift.date >= today;
    })),
    unscheduled: relevant.filter((shift) => !isCalendarDate(shift.date)),
  };
}

export function shiftTimestamp(shift: Shift, field: 'startAt' | 'endAt'): number | null {
  const timestamp = shift[field];
  if (timestamp && typeof timestamp.toMillis === 'function') return timestamp.toMillis();
  if (!isCalendarDate(shift.date) || !hasValidTimeRange(shift)) return null;
  try {
    const day = field === 'endAt' && shift.shiftType === 'night' ? nextDate(shift.date) : shift.date;
    return bratislavaInstant(day, field === 'startAt' ? shift.start : shift.end).getTime();
  } catch {
    return null;
  }
}
