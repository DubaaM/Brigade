import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from './useAuth';
import type { AuthState } from './useAuth';

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const state = useAuth();
  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useSession(): AuthState {
  const state = useContext(AuthContext);
  if (!state) throw new Error('useSession must be used within AuthProvider');
  return state;
}
