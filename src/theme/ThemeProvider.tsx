import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { readPreference, resolveScheme, writePreference } from './appearance';
import type { AppearancePreference } from './appearance';
import { palettes } from './palette';
import type { ColorScheme, ThemeColors } from './palette';

type ThemeContextValue = {
  colors: ThemeColors;
  scheme: ColorScheme;
  preference: AppearancePreference;
  ready: boolean;
  saving: boolean;
  error: string;
  setPreference: (preference: AppearancePreference) => Promise<void>;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreference] = useState<AppearancePreference>('system');
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const isSaving = useRef(false);

  useEffect(() => {
    let active = true;
    const loadPreference = async () => {
      try {
        const saved = await readPreference(AsyncStorage);
        if (active) setPreference(saved);
      } catch {
        if (active) setError('Could not load your appearance setting.');
      } finally {
        if (active) setReady(true);
      }
    };
    void loadPreference();
    return () => { active = false; };
  }, []);

  const savePreference = async (next: AppearancePreference) => {
    if (!ready || isSaving.current) return;
    isSaving.current = true;
    setSaving(true);
    setError('');
    try {
      await writePreference(AsyncStorage, next);
      setPreference(next);
    } catch {
      setError('Could not save your appearance setting. Please try again.');
    } finally {
      isSaving.current = false;
      setSaving(false);
    }
  };

  const scheme = resolveScheme(preference, systemScheme);
  return (
    <ThemeContext.Provider value={{
      colors: palettes[scheme], scheme, preference, ready, saving, error, setPreference: savePreference,
    }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme must be used within ThemeProvider');
  return theme;
}
