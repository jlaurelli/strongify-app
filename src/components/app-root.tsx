import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import type { Database } from '@/db/database';
import type { Startup } from '@/db/use-database-ready';
import { DatabaseProvider } from '@/components/database-provider';
import { RestTimerNotification } from '@/components/rest-timer-notification';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useAppColorScheme } from '@/hooks/use-app-color-scheme';
import { ColorSchemeContext, useTheme } from '@/hooks/use-theme';

/** The root Stack's settings: the tabs always sit beneath the Active Workout, even when it is opened by link. */
export const ROOT_STACK_SETTINGS = { anchor: '(tabs)' };

/**
 * One view per startup state: a loading view while the database is prepared, the error if it
 * could not be, and the app once it is Ready. The theme setting lives in the database, so the
 * loading and failure views use the default colours.
 */
export function StartupRoot({ startup }: { startup: Startup }) {
  switch (startup.status) {
    case 'loading':
      return (
        <StartupMessage>
          <ActivityIndicator />
          <ThemedText themeColor="textSecondary">Opening your data…</ThemedText>
        </StartupMessage>
      );
    case 'failed':
      return (
        <StartupMessage>
          <ThemedText selectable>Could not open the database: {startup.error.message}</ThemedText>
        </StartupMessage>
      );
    case 'ready':
      return <AppRoot db={startup.db} />;
  }
}

function StartupMessage({ children }: { children: ReactNode }) {
  const colors = useTheme();
  return <View style={[styles.message, { backgroundColor: colors.background }]}>{children}</View>;
}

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

const styles = StyleSheet.create({
  message: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: Spacing.three, padding: Spacing.four },
});
