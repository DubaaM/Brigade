import {
  addDoc, collection, deleteDoc, doc, onSnapshot, query, setDoc, updateDoc, where,
} from 'firebase/firestore';
import type { Application, AppUser, NewShift, Role, Shift } from '../types';
import { db } from './firebase';
import { acceptApplication } from './shiftActions';

export function observeShifts(
  onChange: (shifts: Shift[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(collection(db, 'shifts'), (snapshot) => {
    onChange(snapshot.docs.map((item) => {
      const data = item.data();
      return {
        id: item.id, title: data.title, shiftType: data.shiftType, date: data.date, start: data.start,
        end: data.end, capacity: data.capacity, companyId: data.companyId,
        acceptedCount: data.acceptedCount,
        cancelled: data.cancelled,
        startAt: data.startAt,
        endAt: data.endAt,
      };
    }));
  }, onError);
}

export function observeApplications(
  userId: string,
  role: Role,
  onChange: (applications: Application[]) => void,
  onError: (error: Error) => void,
): () => void {
  const applicationsQuery = query(
    collection(db, 'applications'),
    where(role === 'worker' ? 'workerId' : 'companyId', '==', userId),
  );
  return onSnapshot(applicationsQuery, (snapshot) => {
    onChange(snapshot.docs.map((item) => {
      const data = item.data();
      return {
        id: item.id, shiftId: data.shiftId, workerEmail: data.workerEmail, status: data.status,
      };
    }));
  }, onError);
}

export async function createShift(shift: NewShift): Promise<void> {
  await addDoc(collection(db, 'shifts'), {
    ...shift, acceptedCount: 0, lastAcceptedApplicationId: '',
  });
}

export async function applyToShift(user: AppUser, shift: Shift): Promise<void> {
  if (!user.email) throw new Error('Your account needs an email address to apply.');
  await setDoc(doc(db, 'applications', `${shift.id}_${user.uid}`), {
    shiftId: shift.id, workerId: user.uid, companyId: shift.companyId,
    workerEmail: user.email, status: 'pending',
  });
}

export async function withdrawApplication(application: Application): Promise<void> {
  await deleteDoc(doc(db, 'applications', application.id));
}

export async function cancelShift(shift: Shift): Promise<void> {
  await updateDoc(doc(db, 'shifts', shift.id), { cancelled: true });
}

export async function editShift(shiftId: string, changes: {
  capacity: number; date?: string; start?: string; end?: string; shiftType?: NewShift['shiftType'];
  startAt?: NewShift['startAt']; endAt?: NewShift['endAt'];
}): Promise<void> {
  await updateDoc(doc(db, 'shifts', shiftId), changes);
}

export async function decideApplication(
  application: Application,
  decision: 'accepted' | 'rejected',
): Promise<void> {
  if (decision === 'rejected') {
    await updateDoc(doc(db, 'applications', application.id), { status: decision });
    return;
  }
  await acceptApplication(db, application.id);
}
