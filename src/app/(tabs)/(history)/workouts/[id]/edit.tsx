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

export default function EditWorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const workout = useWorkoutView(id);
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

function useLeaveEditing(id: string, name: string | null): () => void {
  const act = useAction();
  const navigation = useNavigation();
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
