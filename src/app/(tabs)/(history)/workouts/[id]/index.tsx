import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert, StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { useRead } from '@/components/database-provider';
import { PersonalRecordsList } from '@/components/personal-records-list';
import { SaveAsRoutine } from '@/components/save-as-routine';
import { Screen } from '@/components/screen';
import { setText } from '@/components/set-text';
import { ThemedText } from '@/components/themed-text';
import { workoutDateText, workoutTimeText } from '@/components/workout-date-text';
import { Spacing } from '@/constants/theme';
import type { Database } from '@/db/database';
import { loggedSetOf, valuesFromPerformance } from '@/db/set-values';
import { getSettings } from '@/db/settings';
import { deleteWorkout, findWorkout, workoutRecords } from '@/db/workouts';
import { formatWorkoutDuration, secondsBetween } from '@/domain/duration';
import { setNumbers } from '@/domain/set-number';
import { isFinished } from '@/domain/workout-state';
import { useAction } from '@/hooks/use-action';
import { useTheme } from '@/hooks/use-theme';

/** A finished Workout as logged, in the Display Unit. Opening it only reads; edits and deleting are taps. */
export default function WorkoutDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useTheme();
  const detail = useRead((db) => readDetail(db, id));

  if (!detail) {
    return (
      <Screen testID="workout-detail-screen">
        <Stack.Screen options={{ title: 'Workout' }} />
        <ThemedText themeColor="textSecondary">That Workout no longer exists.</ThemedText>
      </Screen>
    );
  }

  const { workout, records, displayUnit } = detail;
  if (!isFinished(workout)) {
    return (
      <Screen testID="workout-detail-screen">
        <Stack.Screen options={{ title: workout.name }} />
        <ThemedText themeColor="textSecondary">This Workout is still in progress.</ThemedText>
      </Screen>
    );
  }

  return (
    <Screen testID="workout-detail-screen">
      <Stack.Screen options={{ title: workout.name }} />
      <View style={styles.section}>
        <ThemedText themeColor="textSecondary">
          {`${workoutDateText(workout.startedAt)} · ${workoutTimeText(workout.startedAt)} – ${workoutTimeText(workout.finishedAt)} · ${formatWorkoutDuration(secondsBetween(workout.startedAt, workout.finishedAt))}`}
        </ThemedText>
        {workout.notes && <ThemedText>{workout.notes}</ThemedText>}
        <ActionButton
          label="Edit Workout"
          onPress={() => router.push({ pathname: '/workouts/[id]/edit', params: { id: workout.id } })}
        />
      </View>

      {workout.exercises.map((workoutExercise, i) => {
        const sets = workoutExercise.sets.map((set) => loggedSetOf(workoutExercise.exercise.kind, set)).filter((set) => set !== null);
        const numbers = setNumbers(sets);
        return (
          <View
            key={workoutExercise.id}
            testID={`workout-exercise-${i}`}
            style={[styles.exercise, { backgroundColor: colors.backgroundElement }]}>
            <ThemedText type="smallBold" accessibilityRole="header">
              {workoutExercise.exercise.name}
            </ThemedText>
            {workoutExercise.notes && (
              <ThemedText type="small" themeColor="textSecondary">
                {workoutExercise.notes}
              </ThemedText>
            )}
            {sets.map((set, s) => (
              <View key={s} style={styles.set}>
                <ThemedText type="small" themeColor={set.isWarmUp ? 'warmUp' : 'textSecondary'} style={styles.setLabel}>
                  {set.isWarmUp ? 'W' : String(numbers[s])}
                </ThemedText>
                <ThemedText>{setText(workoutExercise.exercise.kind, valuesFromPerformance(workoutExercise.exercise.kind, set), displayUnit)}</ThemedText>
              </View>
            ))}
          </View>
        );
      })}

      {records.length > 0 && (
        <View style={styles.section}>
          <ThemedText type="subtitle" accessibilityRole="header">
            🏆 Personal Records
          </ThemedText>
          {records.map(({ exercise, records: exerciseRecords }) => (
            <View key={exercise.id} style={styles.records}>
              <ThemedText type="smallBold">{exercise.name}</ThemedText>
              <PersonalRecordsList records={exerciseRecords} displayUnit={displayUnit} />
            </View>
          ))}
        </View>
      )}

      <SaveAsRoutine workoutId={workout.id} suggestedName={workout.name} />
      <DeleteWorkoutButton workout={workout} />
    </Screen>
  );
}

/** Deletes the Workout after confirmation and returns to History. */
function DeleteWorkoutButton({ workout }: { workout: { id: string; name: string } }) {
  const act = useAction();
  const confirm = () =>
    Alert.alert(`Delete ${workout.name}?`, 'Its Sets will be removed from History. This cannot be undone.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          router.dismissTo('/');
          act((db) => deleteWorkout(db, workout.id));
        },
      },
    ]);
  return <ActionButton label="Delete Workout" destructive onPress={confirm} />;
}

function readDetail(db: Database, id: string) {
  const workout = findWorkout(db, id);
  if (!workout) return null;
  return {
    workout,
    records: isFinished(workout) ? workoutRecords(db, id) : [],
    displayUnit: getSettings(db).displayUnit,
  };
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two },
  exercise: { padding: Spacing.three, borderRadius: Spacing.two, gap: Spacing.one },
  records: { gap: Spacing.one },
  set: { flexDirection: 'row', gap: Spacing.three },
  setLabel: { width: Spacing.four, lineHeight: 24 },
});
