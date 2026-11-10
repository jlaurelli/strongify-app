import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { useRead } from '@/components/database-provider';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { listRoutines } from '@/db/routines';
import { useStartWorkout } from '@/hooks/use-start-workout';
import { useTheme } from '@/hooks/use-theme';

export default function WorkoutScreen() {
  const routines = useRead(listRoutines);
  const start = useStartWorkout();
  const colors = useTheme();

  return (
    <Screen title="Workout">
      <Pressable
        accessibilityRole="button"
        style={[styles.primary, { backgroundColor: colors.accent }]}
        onPress={() => start()}>
        <ThemedText type="smallBold" themeColor="onAccent">
          Start empty Workout
        </ThemedText>
      </Pressable>

      <View style={styles.section}>
        <ThemedText type="subtitle">Routines</ThemedText>
        {routines.map((routine) => (
          <Pressable
            key={routine.id}
            accessibilityRole="button"
            accessibilityLabel={`Start ${routine.name}`}
            style={[styles.routine, { backgroundColor: colors.backgroundElement }]}
            onPress={() => start(routine.id)}>
            <ThemedText>{routine.name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Start
            </ThemedText>
          </Pressable>
        ))}
        <ActionButton label="Manage Routines" onPress={() => router.push('/workout/routines')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  primary: { alignItems: 'center', paddingVertical: Spacing.three, borderRadius: Spacing.three },
  section: { gap: Spacing.two },
  routine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
});
