import { Stack } from 'expo-router';

import { useTheme } from '@/hooks/use-theme';

// A link straight to a Workout still has the History list underneath it to go back to.
export const unstable_settings = { anchor: 'index' };

/** The History tab: the list of finished Workouts at `/`, with each Workout's screens stacked on it. */
export default function HistoryLayout() {
  const colors = useTheme();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  );
}
