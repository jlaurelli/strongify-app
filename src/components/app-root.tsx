import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import type { Database } from '@/db/database';
import { DatabaseProvider } from '@/components/database-provider';
import { RestTimerNotification } from '@/components/rest-timer-notification';
import { useAppColorScheme } from '@/hooks/use-app-color-scheme';
import { ColorSchemeContext } from '@/hooks/use-theme';

export const ROOT_STACK_SETTINGS = { anchor: '(tabs)' };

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
