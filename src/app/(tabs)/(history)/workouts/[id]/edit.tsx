import { router, Stack, useLocalSearchParams, useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { ActiveWorkoutScreen } from '@/components/active-workout/active-workout-screen';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { workoutDateText } from '@/components/workout-date-text';
import { WorkoutTimesButton } from '@/components/workout-times';
import { deleteWorkout, saveWorkoutEdits } from '@/db/workouts';
import { isFinished } from '@/domain/workout-state';
import { useAction } from '@/hooks/use-action';
import { useWorkoutView } from '@/hooks/use-active-workout';

/**
 * Editing a finished Workout with the Active Workout's controls, which write as the lifter taps.
 * A finished Workout never starts the Rest Timer. Leaving, by Done or by going back, tidies it up
 * (Sets left incomplete are dropped); with nothing completed it offers to keep editing or delete
 * the Workout. Opening it only reads.
 */
export default function EditWorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const workout = useWorkoutView(id);
  // Only a finished Workout is being edited; the others just show a message.
  const leave = useLeaveEditing(id, workout && isFinished(workout) ? workout.name : null);

  if (!workout || !isFinished(workout)) {
    return (
      <Screen testID="edit-workout-screen">
        <Stack.Screen options={{ title: 'Edit Workout' }} />
        <ThemedText themeColor="textSecondary">
          {workout ? 'This Workout is still in progress.' : 'That Workout no longer exists.'}
        </ThemedText>
      </Screen>
    );
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ActiveWorkoutScreen
        workout={workout}
        editing={{
          subtitle: workoutDateText(workout.startedAt),
          details: <WorkoutTimesButton workout={workout} />,
          onDone: leave,
        }}
      />
    </>
  );
}

/**
 * Every way out of the editor saves the edits first. Done shows the Workout; going back (or any
 * other navigation away) carries on where it was going. With nothing completed there is nothing
 * to keep, so leaving offers to keep editing or delete the Workout instead.
 * `name` is the Workout being edited, or null when there is nothing to hold the lifter for.
 * Returns Done's handler.
 */
function useLeaveEditing(id: string, name: string | null): () => void {
  const act = useAction();
  const navigation = useNavigation();
  // Set once the edits are saved or the Workout deleted; the screen then lets the lifter go.
  const [exit, setExit] = useState<(() => void) | null>(null);

  useEffect(() => {
    exit?.();
  }, [exit]);

  const leave = (go: () => void) => {
    const saved = act(
      (db) => {
        saveWorkoutEdits(db, id);
        return true;
      },
      {
        nothingLogged: () =>
          Alert.alert('Nothing logged', `${name} has no completed Sets. Complete a Set, or delete the Workout.`, [
            { text: 'Keep editing', style: 'cancel' },
            {
              text: 'Delete Workout',
              style: 'destructive',
              onPress: () =>
                setExit(() => () => {
                  router.dismissTo('/');
                  act((db) => deleteWorkout(db, id));
                }),
            },
          ]),
      },
    );
    if (saved) setExit(() => go);
  };

  usePreventRemove(name !== null && exit === null, ({ data }) => leave(() => navigation.dispatch(data.action)));

  return () => leave(() => router.dismissTo({ pathname: '/workouts/[id]', params: { id } }));
}
