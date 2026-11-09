import { useColorScheme as useSystemColorScheme } from 'react-native';

import { useRead } from '@/db/database-context';
import { getSettings } from '@/db/settings';

/** The colour scheme from the theme setting; System follows the phone, falling back to dark. */
export function useColorScheme(): 'light' | 'dark' {
  const { theme } = useRead(getSettings);
  const system = useSystemColorScheme();
  if (theme !== 'system') return theme;
  return system === 'light' ? 'light' : 'dark';
}
