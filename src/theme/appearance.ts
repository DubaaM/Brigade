import type { ColorScheme } from './palette';

export type AppearancePreference = 'system' | 'light' | 'dark';

type PreferenceStorage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
};

const storageKey = '@brigade/appearance';

export async function readPreference(storage: PreferenceStorage): Promise<AppearancePreference> {
  const saved = await storage.getItem(storageKey);
  if (saved === null || saved === 'system') return 'system';
  if (saved === 'light' || saved === 'dark') return saved;
  throw new Error('Invalid appearance preference');
}

export async function writePreference(storage: PreferenceStorage, preference: AppearancePreference): Promise<void> {
  await storage.setItem(storageKey, preference);
}

export function resolveScheme(preference: AppearancePreference, systemScheme: ColorScheme | null | undefined): ColorScheme {
  return preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;
}
