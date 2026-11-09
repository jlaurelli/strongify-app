import { createContext, useContext } from 'react';

import { Colors } from '@/constants/theme';

/**
 * The colour scheme in use, resolved once at the root from the theme setting (see AppRoot).
 * Components read it from here instead of each reading the setting from the database,
 * which made every row of a long list cost a query on every render.
 */
export const ColorSchemeContext = createContext<'light' | 'dark'>('dark');

export function useTheme() {
  return Colors[useContext(ColorSchemeContext)];
}
