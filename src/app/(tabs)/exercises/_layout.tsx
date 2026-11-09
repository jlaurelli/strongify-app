import { Stack } from 'expo-router';

import { useTheme } from '@/hooks/use-theme';

// A link straight to an inner screen still has the Exercise list underneath it to go back to.
export const unstable_settings = { anchor: 'index' };

export default function ExercisesLayout() {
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
