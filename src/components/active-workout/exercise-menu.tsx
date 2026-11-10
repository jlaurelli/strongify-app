import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { useReadOnTap } from '@/components/database-provider';
import { ExercisePicker } from '@/components/exercise-picker';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { ExerciseRow } from '@/db/database';
import { getExercise } from '@/db/exercises';
import { moveWorkoutExercise, removeWorkoutExercise, setWorkoutExerciseNotes, swapWorkoutExercise } from '@/db/workouts';
import { useAction } from '@/hooks/use-action';

import { Sheet, SheetTextField } from './sheet';

/** The parts of a Workout's Exercise that its menu needs. */
export type MenuWorkoutExercise = {
  id: string;
  exercise: Pick<ExerciseRow, 'name' | 'kind'>;
  notes: string | null;
  sets: { completedAt: Date | null }[];
};

/**
 * "⋯" beside an Exercise in a Workout: opens a panel for its notes and to move, swap or remove it.
 * Works on any Workout, active or finished. Moves, swaps and removals are written straight away;
 * notes are saved when the panel closes.
 */
export function ExerciseMenu({
  workoutExercise,
  position,
  count,
  onRemoved,
}: {
  workoutExercise: MenuWorkoutExercise;
  /** Where the Exercise is in the Workout (0-based), and how many Exercises the Workout has. */
  position: number;
  count: number;
  onRemoved?: () => void;
}) {
  const act = useAction();
  const readOnTap = useReadOnTap();
  const [open, setOpen] = useState(false);
  const [swapping, setSwapping] = useState(false);
  const [notes, setNotes] = useState('');
  const { name } = workoutExercise.exercise;

  const openMenu = () => {
    setNotes(workoutExercise.notes ?? '');
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setSwapping(false);
  };

  const saveNotesAndClose = () => {
    const typed = notes.trim() === '' ? null : notes;
    if (typed !== workoutExercise.notes) act((db) => setWorkoutExerciseNotes(db, workoutExercise.id, typed));
    close();
  };

  const move = (toIndex: number) => act((db) => moveWorkoutExercise(db, workoutExercise.id, toIndex));

  // Sets carry over to an Exercise of the same Kind; otherwise they are cleared, so ask first.
  const swap = (exerciseId: string) => {
    const swapNow = () => {
      setSwapping(false);
      act((db) => swapWorkoutExercise(db, workoutExercise.id, exerciseId));
    };
    const replacement = readOnTap((db) => getExercise(db, exerciseId));
    const logged = workoutExercise.sets.some((s) => s.completedAt !== null);
    if (replacement.kind === workoutExercise.exercise.kind || !logged) return swapNow();
    Alert.alert(
      `Swap to ${replacement.name}?`,
      `${replacement.name} is measured differently, so the Sets logged for ${name} will be cleared.`,
      [
        { text: 'Keep', style: 'cancel' },
        { text: 'Swap', style: 'destructive', onPress: swapNow },
      ],
    );
  };

  const remove = () =>
    Alert.alert(`Remove ${name}?`, 'Its Sets in this Workout will be removed too.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          close();
          const removed = act((db) => {
            removeWorkoutExercise(db, workoutExercise.id);
            return true;
          });
          if (removed) onRemoved?.();
        },
      },
    ]);

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${name}`} hitSlop={8} onPress={openMenu}>
        <ThemedText type="subtitle" themeColor="textSecondary">
          ⋯
        </ThemedText>
      </Pressable>
      <Sheet
        visible={open}
        title={swapping ? `Swap ${name}` : name}
        closeLabel={swapping ? 'Cancel' : 'Done'}
        onClose={swapping ? () => setSwapping(false) : saveNotesAndClose}>
        {swapping ? (
          <ExercisePicker onPick={swap} />
        ) : (
          <>
            <SheetTextField
              label={`Notes for ${name}`}
              value={notes}
              onChangeText={setNotes}
              placeholder="Seat settings, how it felt…"
              multiline
            />
            <View style={styles.row}>
              <View style={styles.grow}>
                <ActionButton
                  label="↑ Move earlier"
                  accessibilityLabel="Move earlier"
                  disabled={position === 0}
                  onPress={() => move(position - 1)}
                />
              </View>
              <View style={styles.grow}>
                <ActionButton
                  label="↓ Move later"
                  accessibilityLabel="Move later"
                  disabled={position >= count - 1}
                  onPress={() => move(position + 1)}
                />
              </View>
            </View>
            <ActionButton label="Swap Exercise" onPress={() => setSwapping(true)} />
            <ActionButton label="Remove Exercise" destructive onPress={remove} />
          </>
        )}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.two },
  grow: { flex: 1 },
});
