export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
    danger: '#CE2C31',
    /** Untouched values: the Placeholder a Set will log if completed as is. */
    textPlaceholder: '#A0A4AB',
    accent: '#3B6FE0',
    onAccent: '#ffffff',
    success: '#2E9E5B',
    onSuccess: '#ffffff',
    warmUp: '#C98A1B',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
    danger: '#FF6369',
    textPlaceholder: '#5F636A',
    accent: '#5B8DEF',
    onAccent: '#000000',
    success: '#4CC38A',
    onSuccess: '#000000',
    warmUp: '#F0B54A',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;
