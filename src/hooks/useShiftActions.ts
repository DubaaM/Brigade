import { useRef, useState } from 'react';
import { applyToShift, cancelShift, decideApplication, withdrawApplication } from '../services/shifts';
import type { Application, AppUser, Shift } from '../types';

export type DecisionInProgress = {
  applicationId: string;
  decision: 'accepted' | 'rejected';
};

export function useShiftActions(user: AppUser) {
  const [busy, setBusy] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [decisionInProgress, setDecisionInProgress] = useState<DecisionInProgress | null>(null);
  const [error, setError] = useState('');
  const inFlight = useRef(false);

  const perform = async (action: () => Promise<void>, key?: string, decision?: DecisionInProgress) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setBusyKey(key ?? null);
    setDecisionInProgress(decision ?? null);
    setError('');
    try {
      await action();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'An unexpected error occurred.');
    } finally {
      inFlight.current = false;
      setBusyKey(null);
      setDecisionInProgress(null);
      setBusy(false);
    }
  };

  return {
    busy, busyKey, decisionInProgress, error, perform,
    apply: (shift: Shift) => perform(() => applyToShift(user, shift), shift.id),
    withdraw: (application: Application) => perform(() => withdrawApplication(application), application.shiftId),
    cancel: (shift: Shift) => perform(() => cancelShift(shift), shift.id),
    decide: (application: Application, decision: 'accepted' | 'rejected') =>
      perform(() => decideApplication(application, decision), application.shiftId, {
        applicationId: application.id, decision,
      }),
  };
}
