import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { useRead } from '@/components/database-provider';
import { personalRecordLabel } from '@/components/personal-record-label';
import { SaveAsRoutine } from '@/components/save-as-routine';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { Database } from '@/db/database';
import { RuleViolation } from '@/db/errors';
import { getRoutine, updateRoutineFromWorkout } from '@/db/routines';
import { getSettings } from '@/db/settings';
import { getWorkout, routineChangedBy, workoutRecords } from '@/db/workouts';
import { useAction } from '@/hooks/use-action';
import { useCollapseActiveWorkout } from '@/hooks/use-end-workout';
import { useTheme } from '@/hooks/use-theme';

/**
 * Shown after Finish: the 🏆 new Personal Records, the offer to update the Routine when the
 * Workout's structure changed, and saving the Workout as a new Routine. Opening it only reads.
 */
export default function WorkoutSummaryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const summary = useRead((db) => readSummary(db, id));
  const done = useCollapseActiveWorkout();

  if (!summary) {
    return (
      <Screen title="Workout">
        <ThemedText themeColor="textSecondary">That Workout no longer exists.</ThemedText>
        <ActionButton label="Done" onPress={done} />
      </Screen>
    );
  }

  const { workout, records, displayUnit, changedRoutine } = summary;
  return (
    <Screen title={`${workout.name} finished`}>
      {records.length > 0 && (
        <View style={styles.section}>
          <ThemedText type="subtitle">🏆 New Personal Records</ThemedText>
          {records.map(({ exercise, records: exerciseRecords }) => (
            <View key={exercise.id} style={styles.exercise}>
              <ThemedText type="smallBold" accessibilityRole="header">
                {exercise.name}
              </ThemedText>
              {exerciseRecords.map((record) => (
                <ThemedText key={record.type}>{personalRecordLabel(record, displayUnit)}</ThemedText>
              ))}
            </View>
          ))}
        </View>
      )}

      {changedRoutine && <UpdateRoutine workoutId={workout.id} routine={changedRoutine} />}

      <SaveAsRoutine workoutId={workout.id} suggestedName={workout.name} />

      <ActionButton label="Done" onPress={done} />
    </Screen>
  );
}

function readSummary(db: Database, workoutId: string) {
  let workout;
  try {
    workout = getWorkout(db, workoutId);
  } catch (error) {
    if (error instanceof RuleViolation && error.code === 'notFound') return null;
    throw error;
  }
  return {
    workout,
    records: workoutRecords(db, workoutId),
    displayUnit: getSettings(db).displayUnit,
    changedRoutine:
      workout.routineId && routineChangedBy(db, workoutId) ? { id: workout.routineId, name: getRoutine(db, workout.routineId).name } : null,
  };
}

/** "Update <Routine> with these changes?" Answering either way puts the question away. */
function UpdateRoutine({ workoutId, routine }: { workoutId: string; routine: { id: string; name: string } }) {
  const act = useAction();
  const colors = useTheme();
  const [declined, setDeclined] = useState(false);
  if (declined) return null;
  return (
    <View style={[styles.question, { backgroundColor: colors.backgroundElement }]}>
      <ThemedText type="smallBold">Update {routine.name} with these changes?</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        This Workout&apos;s Exercises or Set counts differ from the Routine.
      </ThemedText>
      <View style={styles.answers}>
        <ActionButton label={`Keep ${routine.name}`} onPress={() => setDeclined(true)} />
        <ActionButton label={`Update ${routine.name}`} onPress={() => act((db) => updateRoutineFromWorkout(db, routine.id, workoutId))} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.three },
  exercise: { gap: Spacing.one },
  question: { gap: Spacing.two, padding: Spacing.three, borderRadius: Spacing.three },
  answers: { flexDirection: 'row', gap: Spacing.two, justifyContent: 'flex-end' },
});
