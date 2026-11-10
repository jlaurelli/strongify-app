import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert } from 'react-native';

import { ActiveWorkoutScreen } from '@/components/active-workout/active-workout-screen';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { workoutDateText } from '@/components/workout-date-text';
import { WorkoutTimesButton } from '@/components/workout-times';
import { deleteWorkout, saveWorkoutEdits } from '@/db/workouts';
import { useAction } from '@/hooks/use-action';
import { useWorkoutView } from '@/hooks/use-active-workout';

/**
 * Editing a finished Workout with the Active Workout's controls, which write as the lifter taps.
 * A finished Workout never starts the Rest Timer. Done tidies it up (Sets left incomplete are
 * dropped) and returns to the Workout. Opening it only reads.
 */
export default function EditWorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const workout = useWorkoutView(id);
  const done = useDoneEditing(id);

  if (!workout || workout.finishedAt === null) {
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
          details: <WorkoutTimesButton workout={{ ...workout, finishedAt: workout.finishedAt }} />,
          onDone: () => done(workout.name),
        }}
      />
    </>
  );
}

/**
 * Done: saves the edits and shows the Workout. With nothing completed there is nothing to keep,
 * so it offers to delete the Workout instead.
 */
function useDoneEditing(id: string): (name: string) => void {
  const act = useAction();
  const showWorkout = () => router.dismissTo({ pathname: '/workouts/[id]', params: { id } });
  const offerToDelete = (name: string) =>
    Alert.alert('Nothing logged', `${name} has no completed Sets. Complete a Set, or delete the Workout.`, [
      { text: 'Keep editing', style: 'cancel' },
      {
        text: 'Delete Workout',
        style: 'destructive',
        onPress: () => {
          router.dismissTo('/');
          act((db) => deleteWorkout(db, id));
        },
      },
    ]);

  return (name) => {
    const saved = act(
      (db) => {
        saveWorkoutEdits(db, id);
        return true;
      },
      { nothingLogged: () => offerToDelete(name) },
    );
    if (saved) showWorkout();
  };
}
