import { useEffect, useState } from 'react';
import { loadRole, observeAuth } from '../services/auth';
import type { AppUser, Role } from '../types';

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'ready'; user: AppUser; role: Role }
  | { status: 'error'; message: string };

export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    let request = 0;
    const unsubscribe = observeAuth((user) => {
      const currentRequest = ++request;
      if (!user) {
        setState({ status: 'signedOut' });
        return;
      }

      setState({ status: 'loading' });
      loadRole(user).then((role) => {
        if (!active || currentRequest !== request) return;
        if (role !== 'worker' && role !== 'company') {
          setState({ status: 'error', message: 'Your account has an invalid role. Contact an administrator.' });
          return;
        }
        setState({ status: 'ready', user, role });
      }).catch((error: unknown) => {
        if (active && currentRequest === request) {
          setState({
            status: 'error',
            message: error instanceof Error ? error.message : 'Could not load your account.',
          });
        }
      });
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return state;
}
