import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import type { Database } from '@/db/database';
import { DatabaseProvider } from '@/components/database-provider';
import { RestTimerNotification } from '@/components/rest-timer-notification';
import { useAppColorScheme } from '@/hooks/use-app-color-scheme';
import { ColorSchemeContext } from '@/hooks/use-theme';

/** The root Stack's settings: the tabs always sit beneath the Active Workout, even when it is opened by link. */
export const ROOT_STACK_SETTINGS = { anchor: '(tabs)' };

/**
 * Everything below the splash screen: the database, the theme and the root Stack, which holds
 * the tabs and presents the Active Workout over them. Tests render it with an in-memory database.
 */
export function AppRoot({ db }: { db: Database }) {
  return (
    <DatabaseProvider db={db}>
      <RestTimerNotification />
      <ThemedApp />
    </DatabaseProvider>
  );
}

function ThemedApp() {
  const scheme = useAppColorScheme();
  return (
    <ColorSchemeContext value={scheme}>
      <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="active-workout" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="workout-summary/[id]" options={{ presentation: 'fullScreenModal' }} />
        </Stack>
      </ThemeProvider>
    </ColorSchemeContext>
  );
}
