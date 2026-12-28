import type { Timestamp } from 'firebase/firestore';

export type Role = 'worker' | 'company';
export type ApplicationStatus = 'pending' | 'accepted' | 'rejected';
export type ShiftType = 'morning' | 'afternoon' | 'night';

export type AppUser = {
  uid: string;
  email: string | null;
};

export type Shift = {
  id: string;
  title?: string;
  shiftType?: ShiftType;
  date: string;
  start: string;
  end: string;
  capacity: number;
  companyId: string;
  acceptedCount: number;
  cancelled?: boolean;
  startAt?: Timestamp;
  endAt?: Timestamp;
};

export type Application = {
  id: string;
  shiftId: string;
  workerEmail: string;
  status: ApplicationStatus;
};

export type NewShift = Pick<Shift, 'date' | 'start' | 'end' | 'capacity' | 'companyId'> & {
  shiftType: ShiftType;
  startAt: Timestamp;
  endAt: Timestamp;
};

