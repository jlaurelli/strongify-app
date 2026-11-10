import { router, Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { useRead } from '@/components/database-provider';
import { EXERCISE_KIND_LABELS } from '@/components/exercise-kind-label';
import { PersonalRecordsList } from '@/components/personal-records-list';
import { ProgressCharts } from '@/components/progress-charts';
import { Screen } from '@/components/screen';
import { setText } from '@/components/set-text';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { findExercise } from '@/db/exercises';
import { getSettings } from '@/db/settings';
import { exerciseHistory } from '@/db/workouts';
import { personalRecords } from '@/domain/personal-records';
import { useTheme } from '@/hooks/use-theme';

export default function ExerciseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useTheme();
  const exercise = useRead((db) => findExercise(db, id));
  const history = useRead((db) => (exercise ? exerciseHistory(db, exercise.id) : []));
  const { displayUnit } = useRead(getSettings);

  if (!exercise) {
    return (
      <Screen testID="exercise-detail-screen">
        <Stack.Screen options={{ title: 'Exercise' }} />
        <ThemedText themeColor="textSecondary">That Exercise no longer exists.</ThemedText>
      </Screen>
    );
  }

  return (
    <Screen testID="exercise-detail-screen">
      <Stack.Screen options={{ title: exercise.name }} />
      <View style={styles.summary}>
        <ThemedText themeColor="textSecondary">{EXERCISE_KIND_LABELS[exercise.kind]}</ThemedText>
        <ActionButton
          label="Edit Exercise"
          onPress={() => router.push({ pathname: '/exercises/[id]/edit', params: { id: exercise.id } })}
        />
      </View>

      <View style={styles.section} testID="personal-records">
        <ThemedText type="subtitle" accessibilityRole="header">
          Personal Records
        </ThemedText>
        <PersonalRecordsList
          records={personalRecords(exercise.kind, history.flatMap((workout) => workout.sets))}
          displayUnit={displayUnit}
        />
      </View>

      <ProgressCharts exerciseId={exercise.id} kind={exercise.kind} displayUnit={displayUnit} />

      <View style={styles.section}>
        <ThemedText type="subtitle" accessibilityRole="header">
          History
        </ThemedText>
        {history.length === 0 && (
          <ThemedText themeColor="textSecondary">No Sets logged yet. Finished Workouts will appear here.</ThemedText>
        )}
        {history.map((workout) => (
          <View
            key={workout.workoutId}
            testID={`exercise-history-${workout.workoutId}`}
            style={[styles.workout, { backgroundColor: colors.backgroundElement }]}>
            <ThemedText type="smallBold" accessibilityRole="header">
              {workout.name}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {workout.startedAt.toLocaleDateString(undefined, { dateStyle: 'medium' })}
            </ThemedText>
            {workout.sets.map((set, i) => (
              <View key={i} style={styles.set}>
                <ThemedText type="small" themeColor={set.isWarmUp ? 'warmUp' : 'textSecondary'} style={styles.setLabel}>
                  {set.isWarmUp ? 'W' : String(workingSetNumber(workout.sets, i))}
                </ThemedText>
                <ThemedText>{setText(exercise.kind, set, displayUnit)}</ThemedText>
              </View>
            ))}
          </View>
        ))}
      </View>
    </Screen>
  );
}

/** Warm-up Sets are labelled W, so working Sets are numbered without them. */
function workingSetNumber(sets: readonly { isWarmUp: boolean }[], index: number): number {
  return sets.slice(0, index + 1).filter((s) => !s.isWarmUp).length;
}

const styles = StyleSheet.create({
  summary: { gap: Spacing.two },
  section: { gap: Spacing.two },
  workout: { padding: Spacing.three, borderRadius: Spacing.two, gap: Spacing.one },
  set: { flexDirection: 'row', gap: Spacing.three },
  setLabel: { width: Spacing.four, lineHeight: 24 },
});
