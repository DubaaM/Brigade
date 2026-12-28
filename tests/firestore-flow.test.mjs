import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initializeApp, deleteApp } from 'firebase/app';
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, query,
  serverTimestamp, setDoc, setLogLevel, terminate, Timestamp, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { acceptApplication } from '../src/services/shiftActions.ts';
import { bratislavaInstant, nextDate } from '../src/utils/bratislava.ts';

const projectId = 'demo-brigade';
const clients = [];
const year = new Date().getUTCFullYear() + 2;
const date = (month, day) => `${year}-${month}-${day}`;
function withSchedule(shift) {
  return { ...shift,
    startAt: Timestamp.fromDate(bratislavaInstant(shift.date, shift.start)),
    endAt: Timestamp.fromDate(bratislavaInstant(shift.shiftType === 'night' ? nextDate(shift.date) : shift.date, shift.end)),
  };
}

function client(uid) {
  const app = initializeApp({ projectId }, uid);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 18080, {
    mockUserToken: { sub: uid, email: `${uid}@example.com` },
  });
  clients.push({ app, db });
  return db;
}

async function seedCompany(uid) {
  const url = `http://127.0.0.1:18080/v1/projects/${projectId}/databases/(default)/documents/users/${uid}`;
  const response = await fetch(url, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: {
      email: { stringValue: `${uid}@example.com` },
      role: { stringValue: 'company' },
    } }),
  });
  assert.equal(response.ok, true, await response.text());
}

async function seedLegacyShift(id, shift) {
  const url = `http://127.0.0.1:18080/v1/projects/${projectId}/databases/(default)/documents/shifts/${id}`;
  const fields = Object.fromEntries(Object.entries(shift).map(([key, value]) => [
    key, value instanceof Timestamp ? { timestampValue: value.toDate().toISOString() }
      : typeof value === 'number' ? { integerValue: String(value) } : { stringValue: value },
  ]));
  const response = await fetch(url, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields }),
  });
  assert.equal(response.ok, true, await response.text());
}

async function seedLegacyApplication(id, application) {
  const url = `http://127.0.0.1:18080/v1/projects/${projectId}/databases/(default)/documents/applications/${id}`;
  const fields = Object.fromEntries(Object.entries(application).map(([key, value]) => [key, { stringValue: value }]));
  const response = await fetch(url, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields }),
  });
  assert.equal(response.ok, true, await response.text());
}

function denied(promise) {
  return assert.rejects(promise, (error) => error.code === 'permission-denied');
}

test('application flow enforces ownership, status and concurrent capacity', async () => {
  setLogLevel('silent');
  const company = client('company');
  const otherCompany = client('other-company');
  const worker = client('worker');
  const worker2 = client('worker2');
  const newWorker = client('new-worker');
  try {
    await Promise.all([seedCompany('company'), seedCompany('other-company')]);
    for (const [db, uid] of [[worker, 'worker'], [worker2, 'worker2']]) {
      await setDoc(doc(db, 'users', uid), {
        email: `${uid}@example.com`, role: 'worker', createdAt: serverTimestamp(),
      });
    }
    await denied(updateDoc(doc(worker, 'users', 'worker'), { role: 'company' }));
    await denied(setDoc(doc(newWorker, 'users', 'new-worker'), {
      email: 'new-worker@example.com', role: 'company', createdAt: serverTimestamp(),
    }));
    await denied(setDoc(doc(worker, 'users', 'someone-else'), {
      email: 'worker@example.com', role: 'company', createdAt: serverTimestamp(),
    }));
    await setDoc(doc(newWorker, 'users', 'new-worker'), {
      email: 'new-worker@example.com', role: 'worker', createdAt: serverTimestamp(),
    });

    const shift = withSchedule({
      shiftType: 'morning', date: date('01', '01'), start: '09:00', end: '17:00',
      companyId: 'company', capacity: 1, acceptedCount: 0, lastAcceptedApplicationId: '',
    });
    await denied(setDoc(doc(worker, 'shifts', 'shift'), shift));
    await denied(setDoc(doc(otherCompany, 'shifts', 'shift'), shift));
    await denied(setDoc(doc(company, 'shifts', 'invalid-type'), { ...shift, shiftType: 'other' }));
    await denied(setDoc(doc(company, 'shifts', 'extra-title'), { ...shift, title: 'Old title' }));
    const { shiftType, ...withoutType } = shift;
    await denied(setDoc(doc(company, 'shifts', 'old-format'), { ...withoutType, title: 'Old title' }));
    await denied(setDoc(doc(company, 'shifts', 'invalid-time'), { ...shift, start: '25:00' }));
    await denied(setDoc(doc(company, 'shifts', 'invalid-date-format'), { ...shift, date: 'tomorrow' }));
    await denied(setDoc(doc(company, 'shifts', 'mismatched-timestamp'), {
      ...shift, startAt: Timestamp.fromMillis(shift.startAt.toMillis() + 60 * 60 * 1000),
    }));
    await denied(setDoc(doc(company, 'shifts', 'mismatched-end'), {
      ...shift, endAt: Timestamp.fromMillis(shift.endAt.toMillis() + 60 * 60 * 1000),
    }));
    await denied(setDoc(doc(company, 'shifts', 'missing-timestamp'), {
      ...shift, startAt: null,
    }));
    await denied(setDoc(doc(company, 'shifts', 'past'), withSchedule({
      ...shift, date: '2020-01-01',
    })));
    await denied(setDoc(doc(company, 'shifts', 'forged-past'), {
      ...shift, date: '2020-01-01',
    }));
    const lastSunday = (month) => {
      const last = new Date(Date.UTC(year, month, 0));
      return `${year}-${String(month).padStart(2, '0')}-${String(31 - last.getUTCDay()).padStart(2, '0')}`;
    };
    const spring = lastSunday(3);
    const autumn = lastSunday(10);
    for (const [id, day] of [['spring', spring], ['autumn', autumn]]) {
      await setDoc(doc(company, 'shifts', id), withSchedule({
        ...shift, date: day, start: '03:00', end: '04:00',
      }));
      await setDoc(doc(company, 'shifts', `${id}-transition`), withSchedule({
        ...shift, date: day, start: '01:30', end: '03:30',
      }));
    }
    await denied(setDoc(doc(company, 'shifts', 'ambiguous'), {
      ...shift, date: autumn, start: '02:30', end: '04:00',
      startAt: Timestamp.fromDate(new Date(`${autumn}T00:30:00Z`)),
      endAt: Timestamp.fromDate(bratislavaInstant(autumn, '04:00')),
    }));
    await denied(setDoc(doc(company, 'shifts', 'nonexistent'), {
      ...shift, date: spring, start: '02:30', end: '04:00',
      startAt: Timestamp.fromDate(new Date(`${spring}T01:30:00Z`)),
      endAt: Timestamp.fromDate(bratislavaInstant(spring, '04:00')),
    }));
    await denied(setDoc(doc(company, 'shifts', 'day-overnight'), { ...shift, start: '22:00', end: '06:00' }));
    await denied(setDoc(doc(company, 'shifts', 'night-over-24h'), {
      ...shift, shiftType: 'night', start: '06:00', end: '22:00',
    }));
    await setDoc(doc(company, 'shifts', 'night-24h'), withSchedule({
      ...shift, shiftType: 'night', start: '06:00', end: '06:00',
    }));
    await setDoc(doc(company, 'shifts', 'shift'), shift);
    await setDoc(doc(company, 'shifts', 'reject-shift'), shift);

    const application = (shiftId, uid) => ({
      shiftId, workerId: uid, companyId: 'company',
      workerEmail: `${uid}@example.com`, status: 'pending',
    });
    await denied(setDoc(doc(worker, 'applications', 'shift_worker'), {
      ...application('shift', 'worker'), status: 'accepted',
    }));
    await setDoc(doc(worker, 'applications', 'shift_worker'), application('shift', 'worker'));
    await denied(setDoc(doc(worker, 'applications', 'shift_worker'), application('shift', 'worker')));
    await denied(setDoc(doc(worker, 'applications', 'reject-shift_worker'), {
      ...application('reject-shift', 'worker'), workerEmail: 'someone@example.com',
    }));
    await setDoc(doc(worker2, 'applications', 'shift_worker2'), application('shift', 'worker2'));
    await setDoc(doc(worker, 'applications', 'reject-shift_worker'), application('reject-shift', 'worker'));
    await denied(updateDoc(doc(worker, 'applications', 'shift_worker'), { status: 'accepted' }));
    await denied(updateDoc(doc(otherCompany, 'applications', 'shift_worker'), { status: 'rejected' }));
    await denied(getDoc(doc(worker2, 'applications', 'shift_worker')));
    await denied(updateDoc(doc(company, 'applications', 'shift_worker'), { status: 'accepted' }));
    await denied(updateDoc(doc(company, 'shifts', 'shift'), {
      acceptedCount: 1, lastAcceptedApplicationId: 'shift_worker',
    }));

    const batch = writeBatch(company);
    batch.update(doc(company, 'shifts', 'shift'), {
      acceptedCount: 2, lastAcceptedApplicationId: 'shift_worker',
    });
    batch.update(doc(company, 'applications', 'shift_worker'), { status: 'accepted' });
    await denied(batch.commit());

    const results = await Promise.allSettled([
      acceptApplication(company, 'shift_worker'),
      acceptApplication(company, 'shift_worker2'),
    ]);
    assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1,
      results.map((result) => result.status === 'rejected' ? String(result.reason) : 'fulfilled').join('; '));
    assert.equal((await getDoc(doc(company, 'shifts', 'shift'))).data().acceptedCount, 1);
    await denied(setDoc(doc(newWorker, 'applications', 'shift_new-worker'), application('shift', 'new-worker')));
    const applications = await getDocs(query(collection(company, 'applications'), where('companyId', '==', 'company')));
    assert.equal(applications.docs.filter((item) => item.data().status === 'accepted').length, 1);
    const ownApplications = await getDocs(query(collection(worker, 'applications'), where('workerId', '==', 'worker')));
    assert.equal(ownApplications.size, 2);
    await updateDoc(doc(company, 'applications', 'reject-shift_worker'), { status: 'rejected' });
    assert.equal((await getDoc(doc(worker, 'applications', 'reject-shift_worker'))).data().status, 'rejected');
    await denied(updateDoc(doc(company, 'applications', 'reject-shift_worker'), { status: 'accepted' }));

    await setDoc(doc(company, 'shifts', 'night'), withSchedule({
      ...shift, shiftType: 'night', date: date('03', '10'), start: '22:00', end: '06:00',
    }));
    await setDoc(doc(company, 'shifts', 'overlap'), withSchedule({
      ...shift, date: date('03', '11'), start: '05:00', end: '08:00',
    }));
    await setDoc(doc(company, 'shifts', 'boundary'), withSchedule({
      ...shift, date: date('03', '11'), start: '06:00', end: '08:00',
    }));
    for (const id of ['night', 'overlap', 'boundary']) {
      await setDoc(doc(worker, 'applications', `${id}_worker`), application(id, 'worker'));
    }
    await acceptApplication(company, 'night_worker');
    await assert.rejects(acceptApplication(company, 'overlap_worker'), /overlapping shift/);
    await acceptApplication(company, 'boundary_worker');

    await setDoc(doc(otherCompany, 'shifts', 'other-overlap'), withSchedule({
      ...shift, companyId: 'other-company', date: date('03', '11'), start: '05:00', end: '08:00',
    }));
    await setDoc(doc(worker, 'applications', 'other-overlap_worker'), {
      ...application('other-overlap', 'worker'), companyId: 'other-company',
    });
    await acceptApplication(otherCompany, 'other-overlap_worker');

    const { startAt: _startAt, endAt: _endAt, ...legacyFields } = withoutType;
    await seedLegacyShift('legacy', {
      ...legacyFields, title: 'Legacy title', date: date('03', '12'),
    });
    const legacy = (await getDoc(doc(worker, 'shifts', 'legacy'))).data();
    assert.equal(legacy.title, 'Legacy title');
    assert.equal(legacy.shiftType, undefined);
    await denied(setDoc(doc(worker, 'applications', 'legacy_worker'), application('legacy', 'worker')));
    await seedLegacyShift('partial-legacy', {
      ...legacyFields, title: 'Partial legacy', startAt: shift.startAt,
    });
    await denied(setDoc(doc(worker, 'applications', 'partial-legacy_worker'), application('partial-legacy', 'worker')));
    await seedLegacyApplication('legacy_worker', application('legacy', 'worker'));
    await acceptApplication(company, 'legacy_worker');
    await seedLegacyApplication('legacy_worker2', application('legacy', 'worker2'));
    await deleteDoc(doc(worker2, 'applications', 'legacy_worker2'));
    await seedLegacyShift('started', withSchedule({ ...shift, date: '2020-01-01' }));
    await denied(setDoc(doc(worker, 'applications', 'started_worker'), application('started', 'worker')));

    await setDoc(doc(company, 'shifts', 'managed'), withSchedule({
      ...shift, capacity: 2, date: date('04', '01'),
    }));
    await denied(updateDoc(doc(otherCompany, 'shifts', 'managed'), { capacity: 3 }));
    await denied(updateDoc(doc(worker, 'shifts', 'managed'), { cancelled: true }));
    await denied(updateDoc(doc(company, 'shifts', 'managed'), { acceptedCount: 1 }));
    await denied(updateDoc(doc(company, 'shifts', 'managed'), { capacity: 0 }));
    await denied(updateDoc(doc(company, 'shifts', 'managed'), { start: '22:00' }));
    const managedSchedule = withSchedule({ ...shift, date: date('04', '01'), start: '08:00', end: '16:00' });
    await updateDoc(doc(company, 'shifts', 'managed'), {
      start: '08:00', end: '16:00', capacity: 3, startAt: managedSchedule.startAt, endAt: managedSchedule.endAt,
    });

    await setDoc(doc(worker, 'applications', 'managed_worker'), application('managed', 'worker'));
    await denied(deleteDoc(doc(worker2, 'applications', 'managed_worker')));
    await denied(deleteDoc(doc(company, 'applications', 'managed_worker')));
    await deleteDoc(doc(worker, 'applications', 'managed_worker'));
    await setDoc(doc(worker, 'applications', 'managed_worker'), application('managed', 'worker'));
    await acceptApplication(company, 'managed_worker');
    await setDoc(doc(worker2, 'applications', 'managed_worker2'), application('managed', 'worker2'));
    await acceptApplication(company, 'managed_worker2');
    await denied(deleteDoc(doc(worker, 'applications', 'managed_worker')));
    await denied(deleteDoc(doc(worker, 'applications', 'reject-shift_worker')));
    await denied(updateDoc(doc(company, 'shifts', 'managed'), { start: '09:00' }));
    await denied(updateDoc(doc(company, 'shifts', 'managed'), { shiftType: 'afternoon' }));
    await denied(updateDoc(doc(company, 'shifts', 'managed'), {
      startAt: Timestamp.fromMillis(managedSchedule.startAt.toMillis() + 60000),
    }));
    await denied(updateDoc(doc(company, 'shifts', 'managed'), { capacity: 1 }));
    await updateDoc(doc(company, 'shifts', 'managed'), { capacity: 2 });
    assert.equal((await getDoc(doc(company, 'shifts', 'managed'))).data().acceptedCount, 2);
    await updateDoc(doc(company, 'shifts', 'managed'), { cancelled: true });
    await denied(updateDoc(doc(company, 'shifts', 'managed'), { cancelled: false }));
    await denied(updateDoc(doc(company, 'shifts', 'managed'), { capacity: 2 }));
    await denied(setDoc(doc(newWorker, 'applications', 'managed_new-worker'), application('managed', 'new-worker')));
    assert.equal((await getDoc(doc(worker, 'applications', 'managed_worker'))).data().status, 'accepted');
    await setDoc(doc(company, 'shifts', 'after-cancel'), withSchedule({
      ...shift, date: date('04', '01'), start: '08:00', end: '16:00',
    }));
    await setDoc(doc(worker, 'applications', 'after-cancel_worker'), application('after-cancel', 'worker'));
    await acceptApplication(company, 'after-cancel_worker');

    await setDoc(doc(company, 'shifts', 'cancel-pending'), withSchedule({
      ...shift, capacity: 2, date: date('04', '02'),
    }));
    for (const uid of ['worker', 'worker2']) {
      await setDoc(doc(uid === 'worker' ? worker : worker2, 'applications', `cancel-pending_${uid}`),
        application('cancel-pending', uid));
    }
    const simultaneous = writeBatch(company);
    simultaneous.update(doc(company, 'shifts', 'cancel-pending'), { cancelled: true });
    simultaneous.update(doc(company, 'applications', 'cancel-pending_worker'), { status: 'rejected' });
    await denied(simultaneous.commit());
    await updateDoc(doc(company, 'shifts', 'cancel-pending'), { cancelled: true });
    await denied(updateDoc(doc(company, 'applications', 'cancel-pending_worker'), { status: 'rejected' }));
    await assert.rejects(acceptApplication(company, 'cancel-pending_worker'), /cancelled/);
    await deleteDoc(doc(worker, 'applications', 'cancel-pending_worker'));
    await denied(setDoc(doc(worker, 'applications', 'cancel-pending_worker'), application('cancel-pending', 'worker')));
    assert.equal((await getDoc(doc(worker2, 'applications', 'cancel-pending_worker2'))).data().status, 'pending');

    await setDoc(doc(company, 'shifts', 'race-cancel'), withSchedule({
      ...shift, date: date('05', '01'), capacity: 1,
    }));
    await setDoc(doc(worker, 'applications', 'race-cancel_worker'), application('race-cancel', 'worker'));
    const raceResults = await Promise.allSettled([
      acceptApplication(company, 'race-cancel_worker'),
      updateDoc(doc(company, 'shifts', 'race-cancel'), { cancelled: true }),
    ]);
    assert.equal(raceResults[1].status, 'fulfilled');
    const racedShift = (await getDoc(doc(company, 'shifts', 'race-cancel'))).data();
    const racedApplication = (await getDoc(doc(worker, 'applications', 'race-cancel_worker'))).data();
    assert.equal(racedShift.cancelled, true);
    assert.equal(racedShift.acceptedCount, racedApplication.status === 'accepted' ? 1 : 0);
    if (racedApplication.status === 'pending') {
      assert.equal(raceResults[0].status, 'rejected');
    }
  } finally {
    await Promise.all(clients.map(async ({ app, db }) => {
      await terminate(db);
      await deleteApp(app);
    }));
  }
});
