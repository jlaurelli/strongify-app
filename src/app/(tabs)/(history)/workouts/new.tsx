import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { useRead } from '@/components/database-provider';
import { Screen } from '@/components/screen';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { readTimesDraft, TimesFields, timesDraft, type TimesDraft } from '@/components/workout-times';
import { Spacing } from '@/constants/theme';
import { listRoutines } from '@/db/routines';
import { logPastWorkout } from '@/db/workouts';
import { useAction } from '@/hooks/use-action';

const EMPTY = 'empty';

/**
 * Logging a Workout after the fact: pick a Routine (or none), a date and start and end times,
 * then fill it in with the editor. Opening it only reads; the Workout is created on the tap.
 */
export default function LogPastWorkoutScreen() {
  const routines = useRead(listRoutines);
  const act = useAction();
  const [routineId, setRoutineId] = useState(EMPTY);
  // An hour ending now, as a starting point the lifter changes.
  const [draft, setDraft] = useState<TimesDraft>(() => {
    const now = new Date();
    return timesDraft(new Date(now.getTime() - 3600_000), now);
  });

  const log = () => {
    const times = readTimesDraft(draft);
    if (!times) return;
    const id = act((db) => logPastWorkout(db, { ...times, routineId: routineId === EMPTY ? undefined : routineId }));
    if (id) router.replace({ pathname: '/workouts/[id]/edit', params: { id } });
  };

  return (
    <Screen testID="log-past-workout-screen">
      <Stack.Screen options={{ title: 'Log past Workout' }} />
      <View style={styles.section}>
        <TimesFields draft={draft} onChange={setDraft} />
      </View>
      <View style={styles.section}>
        <ThemedText type="smallBold">Routine</ThemedText>
        <SegmentedControl
          label="Routine"
          vertical
          options={[{ value: EMPTY, label: 'Empty Workout' }, ...routines.map((r) => ({ value: r.id, label: r.name }))]}
          value={routineId}
          onChange={setRoutineId}
        />
      </View>
      <ActionButton label="Log Workout" onPress={log} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two },
});
