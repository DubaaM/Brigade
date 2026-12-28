import {
  collection, doc, getDocFromServer, getDocsFromServer, query, runTransaction, where,
} from 'firebase/firestore';
import type { DocumentData, Firestore } from 'firebase/firestore';
import { shiftInterval, shiftsOverlap } from '../utils/calendar.ts';

function timing(data: DocumentData) {
  return { date: data.date, start: data.start, end: data.end, shiftType: data.shiftType,
    startAt: data.startAt, endAt: data.endAt };
}

export async function acceptApplication(db: Firestore, applicationId: string): Promise<void> {
  const applicationRef = doc(db, 'applications', applicationId);
  const application = await getDocFromServer(applicationRef);
  if (!application.exists() || application.data().status !== 'pending') {
    throw new Error('This application is no longer pending.');
  }
  const { shiftId, workerId, companyId } = application.data();
  if (typeof shiftId !== 'string' || typeof workerId !== 'string' || typeof companyId !== 'string') {
    throw new Error('This application needs its worker and shift details updated by an administrator.');
  }
  const target = await getDocFromServer(doc(db, 'shifts', shiftId));
  if (!target.exists()) throw new Error('This shift no longer exists.');
  if (target.data().cancelled === true) throw new Error('This shift has been cancelled.');
  const targetData = timing(target.data());
  if (!shiftInterval(targetData)) {
    throw new Error('Cannot check overlap: this shift needs a valid date and time range.');
  }
  const companyApplications = await getDocsFromServer(
    query(collection(db, 'applications'), where('companyId', '==', companyId)),
  );
  if (companyApplications.docs.some((item) =>
    item.data().status === 'accepted' && typeof item.data().workerId !== 'string')) {
    throw new Error('Cannot check overlap: an accepted application has no valid worker.');
  }
  const accepted = companyApplications.docs.filter((item) =>
    item.data().status === 'accepted' && item.data().workerId === workerId);
  const acceptedShifts = await Promise.all(accepted.map((item) => {
    const acceptedShiftId = item.data().shiftId;
    if (typeof acceptedShiftId !== 'string') {
      throw new Error('Cannot check overlap: an accepted application has no valid shift.');
    }
    return getDocFromServer(doc(db, 'shifts', acceptedShiftId));
  }));
  for (const shift of acceptedShifts) {
    if (!shift.exists()) throw new Error('Cannot check overlap: an accepted shift no longer exists.');
    if (shift.data().cancelled === true) continue;
    const overlaps = shiftsOverlap(targetData, timing(shift.data()));
    if (overlaps === null) {
      throw new Error('Cannot check overlap: an accepted shift needs a valid date and time range.');
    }
    if (overlaps) throw new Error('This worker is already accepted for an overlapping shift at your company.');
  }

  await runTransaction(db, async (transaction) => {
    const currentApplication = await transaction.get(applicationRef);
    if (!currentApplication.exists() || currentApplication.data().status !== 'pending') {
      throw new Error('This application is no longer pending.');
    }
    const shiftRef = doc(db, 'shifts', currentApplication.data().shiftId);
    const shift = await transaction.get(shiftRef);
    if (!shift.exists()) throw new Error('This shift no longer exists.');
    const data = shift.data();
    if (data.cancelled === true) throw new Error('This shift has been cancelled.');
    if (data.date !== targetData.date || data.start !== targetData.start || data.end !== targetData.end ||
      data.shiftType !== targetData.shiftType ||
      data.startAt?.toMillis() !== targetData.startAt?.toMillis() ||
      data.endAt?.toMillis() !== targetData.endAt?.toMillis()) {
      throw new Error('This shift changed. Please try accepting again.');
    }
    if (!Number.isSafeInteger(data.acceptedCount) || data.acceptedCount < 0 ||
      !Number.isSafeInteger(data.capacity) || data.capacity < 1) {
      throw new Error('This shift needs its capacity data updated by an administrator.');
    }
    if (data.acceptedCount >= data.capacity) throw new Error('This shift is full.');
    transaction.update(shiftRef, {
      acceptedCount: data.acceptedCount + 1,
      lastAcceptedApplicationId: applicationId,
    });
    transaction.update(applicationRef, { status: 'accepted' });
  });
}
