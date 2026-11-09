import { useColorScheme as useSystemColorScheme } from 'react-native';

import { useRead } from '@/components/database-provider';
import { getSettings } from '@/db/settings';

/** The colour scheme from the theme setting; System follows the phone, falling back to dark. */
export function useAppColorScheme(): 'light' | 'dark' {
  const { theme } = useRead(getSettings);
  const system = useSystemColorScheme();
  if (theme !== 'system') return theme;
  return system === 'light' ? 'light' : 'dark';
}
