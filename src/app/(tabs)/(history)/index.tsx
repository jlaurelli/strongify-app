import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { useRead } from '@/components/database-provider';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { workoutDateText } from '@/components/workout-date-text';
import { Spacing } from '@/constants/theme';
import { listWorkouts, workoutRecords } from '@/db/workouts';
import { formatWorkoutDuration } from '@/domain/duration';
import { secondsBetween } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';

type ListedWorkout = ReturnType<typeof listWorkouts>[number];

/** Finished Workouts, newest first. Opening the tab only reads. */
export default function HistoryScreen() {
  const workouts = useRead(listWorkouts);

  return (
    <Screen title="History" scroll={false}>
      <FlatList
        data={workouts}
        keyExtractor={(workout) => workout.id}
        renderItem={({ item }) => <WorkoutRow workout={item} />}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <ActionButton label="Log past Workout" onPress={() => router.push('/workouts/new')} />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <ThemedText themeColor="textSecondary">No Workouts yet. Start one from the Workout tab.</ThemedText>
            <ActionButton label="Go to the Workout tab" onPress={() => router.navigate('/workout')} />
          </View>
        }
      />
    </Screen>
  );
}

function WorkoutRow({ workout }: { workout: ListedWorkout }) {
  const colors = useTheme();
  // Read per row, so only the rows on screen work out their Personal Records.
  const recordCount = useRead((db) => workoutRecords(db, workout.id).reduce((n, e) => n + e.records.length, 0));
  const date = workoutDateText(workout.startedAt);
  const duration = workout.finishedAt ? formatWorkoutDuration(secondsBetween(workout.startedAt, workout.finishedAt)) : '';

  return (
    <Pressable
      testID={`workout-${workout.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${workout.name}, ${date}`}
      style={[styles.row, { backgroundColor: colors.backgroundElement }]}
      onPress={() => router.push({ pathname: '/workouts/[id]', params: { id: workout.id } })}>
      <ThemedText type="smallBold">{workout.name}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {`${date} · ${duration}`}
      </ThemedText>
      <ThemedText type="small" numberOfLines={2}>
        {workout.exerciseNames.join(', ')}
      </ThemedText>
      <View style={styles.footer}>
        <ThemedText type="small" themeColor="textSecondary">
          {workout.setCount === 1 ? '1 Set' : `${workout.setCount} Sets`}
        </ThemedText>
        {recordCount > 0 && (
          <ThemedText type="smallBold">
            {recordCount === 1 ? '🏆 1 Personal Record' : `🏆 ${recordCount} Personal Records`}
          </ThemedText>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.three, paddingBottom: Spacing.four },
  empty: { gap: Spacing.three },
  row: { padding: Spacing.three, borderRadius: Spacing.three, gap: Spacing.one },
  footer: { flexDirection: 'row', justifyContent: 'space-between' },
});
