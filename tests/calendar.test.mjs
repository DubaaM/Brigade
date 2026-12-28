import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  calendarDays, calendarSummaries, dateKey, isCalendarDate, isCalendarTime,
  shiftInterval, shiftLabel, shiftsOverlap, sortShifts, upcomingShifts,
} from '../src/utils/calendar.ts';
import { bratislavaInstant, bratislavaParts, nextDate } from '../src/utils/bratislava.ts';

const shift = (id, date, start = '09:00', companyId = 'company') => ({
  id, date, start, companyId, title: id, end: '17:00', capacity: 2, acceptedCount: 0,
});

test('night shifts end the following day and preserve legacy titles', () => {
  const night = { ...shift('night', '2027-01-01', '22:00'), end: '06:00', shiftType: 'night' };
  const overlapping = { ...shift('overlap', '2027-01-02', '05:00'), end: '07:00', shiftType: 'morning' };
  const adjacent = { ...overlapping, start: '06:00', end: '08:00' };
  assert.equal(shiftInterval(night).end - shiftInterval(night).start, 8 * 60);
  assert.equal(shiftsOverlap(night, overlapping), true);
  assert.equal(shiftsOverlap(night, adjacent), false);
  assert.equal(shiftsOverlap(
    { ...night, date: '2027-12-31' },
    { ...overlapping, date: '2028-01-01' },
  ), true);
  assert.equal(shiftInterval({ ...night, end: '23:00' }), null);
  assert.equal(shiftInterval({ ...night, end: '22:00' }).end - shiftInterval(night).start, 24 * 60);
  assert.equal(shiftLabel(night).label, 'Night');
  assert.equal(shiftLabel(shift('Old title', '2027-01-01')).label, 'Old title');
  assert.equal(upcomingShifts([night], [], 'company', 'company', new Date(2027, 0, 2, 5, 59)).upcoming.length, 1);
  assert.equal(upcomingShifts([night], [], 'company', 'company', new Date(2027, 0, 2, 6, 0)).upcoming.length, 0);
});
const app = (shiftId, status, worker = 'worker') => ({
  id: `${shiftId}_${worker}`, shiftId, status, workerEmail: `${worker}@example.com`,
});

test('calendar validates real local dates and constructs complete weeks', () => {
  assert.equal(isCalendarDate('2028-02-29'), true);
  for (const invalid of ['2027-02-29', '2027-13-01', '2027-2-01', 'not a date', null]) {
    assert.equal(isCalendarDate(invalid), false);
  }
  assert.equal(dateKey(new Date(2027, 0, 1, 0, 30)), '2027-01-01');
  const days = calendarDays(2027, 0);
  assert.equal(days.length % 7, 0);
  assert.equal(days.indexOf('2027-01-01'), 5);
  assert.equal(days.filter(Boolean).length, 31);
  assert.equal(isCalendarTime('23:59'), true);
  assert.equal(isCalendarTime('24:00'), false);
});

test('summaries separate worker statuses and count only company pending applications', () => {
  const shifts = [
    { ...shift('open', '2027-01-01'), startAt: { toMillis: () => Date.UTC(2027, 0, 1, 8) },
      endAt: { toMillis: () => Date.UTC(2027, 0, 1, 16) } }, shift('pending', '2027-01-01'),
    shift('accepted', '2027-01-01'), shift('rejected', '2027-01-02'),
    shift('other', '2027-01-01', '09:00', 'other'),
    shift('bad', 'tomorrow'),
  ];
  const apps = [app('pending', 'pending'), app('pending', 'pending', 'worker2'), app('accepted', 'accepted'),
    app('rejected', 'rejected'), app('other', 'pending')];
  const worker = calendarSummaries(shifts, apps, 'worker', 'worker', new Date('2026-12-31T12:00:00Z'));
  assert.deepEqual(worker['2027-01-01'], {
    shiftCount: 4, pendingCount: 0, open: true, applied: true, accepted: true, cancelled: false,
  });
  assert.equal(worker.tomorrow, undefined);
  assert.equal(worker['2027-01-02'].applied, true);
  assert.equal(calendarSummaries(shifts, [], 'worker', 'worker',
    new Date('2027-01-01T08:00:00Z'))['2027-01-01'].open, false);
  assert.equal(calendarSummaries([{ ...shifts[0], acceptedCount: 2 }], [], 'worker', 'worker',
    new Date('2026-12-31T12:00:00Z'))['2027-01-01'].open, false);
  const company = calendarSummaries(shifts, apps, 'company', 'company');
  assert.equal(company['2027-01-01'].shiftCount, 3);
  assert.equal(company['2027-01-01'].pendingCount, 2);
});

test('upcoming lists preserve unscheduled items and sort known times before malformed times', () => {
  const shifts = [
    shift('past', '2026-12-31'), { ...shift('late', '2027-01-01', '17:00'), end: '19:00' },
    shift('bad-time', '2027-01-01', 'morning'), shift('early', '2027-01-01', '08:00'),
    { ...shift('ended', '2027-01-01', '07:00'), end: '08:00' },
    { ...shift('bad-end', '2027-01-01', '06:00'), end: '05:00' },
    shift('bad-date', 'tomorrow'), shift('other', '2027-01-02', '09:00', 'other'),
  ];
  const apps = [app('past', 'accepted'), app('late', 'pending'), app('bad-time', 'rejected'), app('bad-date', 'pending')];
  const now = new Date(2027, 0, 1, 8, 30);
  assert.deepEqual(upcomingShifts(shifts, apps, 'worker', 'worker', now).upcoming.map((s) => s.id), ['late', 'bad-time']);
  const company = upcomingShifts(shifts, apps, 'company', 'company', now);
  assert.deepEqual(company.upcoming.map((s) => s.id), ['early', 'late', 'bad-end', 'bad-time']);
  assert.deepEqual(company.unscheduled.map((s) => s.id), ['bad-date']);
  assert.deepEqual(sortShifts(shifts.filter((s) => s.date === '2027-01-01')).map((s) => s.id),
    ['ended', 'early', 'late', 'bad-end', 'bad-time']);
});

test('cancelled shifts stay visible but are not open or counted as pending', () => {
  const cancelled = { ...shift('cancelled', '2027-05-01'), cancelled: true };
  const apps = [app('cancelled', 'pending')];
  const worker = calendarSummaries([cancelled], [], 'worker', 'worker')['2027-05-01'];
  assert.equal(worker.cancelled, true);
  assert.equal(worker.open, false);
  const company = calendarSummaries([cancelled], apps, 'company', 'company')['2027-05-01'];
  assert.equal(company.shiftCount, 1);
  assert.equal(company.pendingCount, 0);
  assert.equal(upcomingShifts([cancelled], apps, 'worker', 'worker', new Date(2027, 3, 30)).upcoming.length, 1);
});

test('Bratislava dates, daylight saving transitions and overnight intervals use real instants', () => {
  assert.equal(bratislavaParts(new Date('2027-01-01T23:30:00Z')).date, '2027-01-02');
  assert.equal(bratislavaParts(new Date('2027-07-01T22:30:00Z')).date, '2027-07-02');
  assert.equal(bratislavaInstant('2027-03-28', '03:00').toISOString(), '2027-03-28T01:00:00.000Z');
  assert.throws(() => bratislavaInstant('2027-03-28', '02:30'), /daylight saving/);
  assert.throws(() => bratislavaInstant('2027-10-31', '02:30'), /daylight saving/);
  assert.equal(nextDate('2027-12-31'), '2028-01-01');
  const night = { date: '2027-03-27', start: '22:00', end: '06:00', shiftType: 'night' };
  assert.equal(shiftInterval(night).end - shiftInterval(night).start, 7 * 60);
  assert.equal(shiftsOverlap(night, { date: '2027-03-28', start: '06:00', end: '07:00' }), false);
  assert.equal(shiftInterval({ ...night, end: '02:30' }), null);
});
