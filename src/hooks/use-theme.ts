import { createContext, useContext } from 'react';

import { Colors } from '@/constants/theme';

export const ColorSchemeContext = createContext<'light' | 'dark'>('dark');

export function useTheme() {
  return Colors[useContext(ColorSchemeContext)];
}
