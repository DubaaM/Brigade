import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { observeApplications, observeShifts } from '../services/shifts';
import type { Application, Role, Shift } from '../types';

type ShiftData = {
  shifts: Shift[] | null;
  applications: Application[] | null;
  error: string;
  retry: () => void;
};

const ShiftDataContext = createContext<ShiftData | null>(null);

export function ShiftDataProvider({ userId, role, children }: {
  userId: string; role: Role; children: ReactNode;
}) {
  const [shifts, setShifts] = useState<Shift[] | null>(null);
  const [applications, setApplications] = useState<Application[] | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const stopShifts = observeShifts(setShifts, (e) => setError(`Could not load shifts: ${e.message}`));
    const stopApplications = observeApplications(
      userId, role, setApplications, (e) => setError(`Could not load applications: ${e.message}`),
    );
    return () => {
      stopShifts();
      stopApplications();
    };
  }, [userId, role, attempt]);

  const retry = () => {
    setShifts(null);
    setApplications(null);
    setError('');
    setAttempt((previous) => previous + 1);
  };

  return (
    <ShiftDataContext.Provider value={{ shifts, applications, error, retry }}>
      {children}
    </ShiftDataContext.Provider>
  );
}

export function useShiftData(): ShiftData {
  const data = useContext(ShiftDataContext);
  if (!data) throw new Error('useShiftData must be used within ShiftDataProvider');
  return data;
}
