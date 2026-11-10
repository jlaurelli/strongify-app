import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { addSet, adjustRestTimer, completeSet, stopRestTimer, uncompleteSet } from '@/db/workouts';
import { formatDuration, secondsBetween } from '@/domain/duration';
import { useAction } from '@/hooks/use-action';
import type { ActiveWorkoutExercise, ActiveWorkoutView } from '@/hooks/use-active-workout';
import { useCollapseActiveWorkout, useEndWorkout } from '@/hooks/use-end-workout';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';

import { AddExerciseButton } from './add-exercise-button';
import { ExerciseMenu } from './exercise-menu';
import { RestTimer, restSecondsLeft, type CoveredByRestTimer } from './rest-timer';
import { SetCard } from './set-card';
import { SetDots } from './set-dots';
import { SetPager, type PageStep } from './set-pager';
import { WorkoutDetailsButton } from './workout-details-button';

/**
 * Edit mode, for a finished Workout: the header shows `subtitle` (such as its date) instead of the
 * clock, and Done instead of Collapse, Discard and Finish; `details` sits below the header. Completing
 * a Set in a finished Workout never starts the Rest Timer, so none is shown.
 */
export type EditMode = { subtitle: string; details?: ReactNode; onDone: () => void };

/**
 * The Focus layout: one Set at a time. A header with the Workout's name, clock and Finish; a chip
 * per Exercise; the current Set filling the screen; set dots; and one large button.
 *
 * Which Exercise and Set are shown is screen state, keyed by id so it survives Sets and
 * Exercises being added, removed or reordered. A null Set follows the next one still to do.
 */
export function ActiveWorkoutScreen({ workout, editing }: { workout: ActiveWorkoutView; editing?: EditMode }) {
  const colors = useTheme();
  const act = useAction();
  const collapse = useCollapseActiveWorkout();
  const { finish, discard } = useEndWorkout(workout);
  const now = useNow();

  const [exerciseId, setExerciseId] = useState<string | null>(null);
  const [selectedSetId, setSelectedSetId] = useState<string | null>(null);
  const [headerBottom, setHeaderBottom] = useState(0);
  const insets = useSafeAreaInsets();

  // While resting, the Rest Timer covers everything below the header: hidden from screen readers too.
  const resting = !editing && restSecondsLeft(workout.restEndsAt, now) > 0;
  const covered: CoveredByRestTimer = resting
    ? { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' }
    : {};

  const exerciseIndex = Math.max(0, workout.exercises.findIndex((e) => e.id === exerciseId));
  const workoutExercise: ActiveWorkoutExercise | undefined = workout.exercises[exerciseIndex];

  const chooseExercise = (id: string | null) => {
    setExerciseId(id);
    setSelectedSetId(null);
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <View style={styles.header} onLayout={(e) => setHeaderBottom(e.nativeEvent.layout.y + e.nativeEvent.layout.height)}>
        {!editing && (
          <Pressable accessibilityRole="button" accessibilityLabel="Collapse" hitSlop={8} onPress={collapse}>
            <ThemedText type="smallBold">⌄</ThemedText>
          </Pressable>
        )}
        <WorkoutDetailsButton workout={workout} style={styles.headerTitle}>
          <ThemedText type="smallBold" numberOfLines={1}>
            {workout.name}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={styles.clock}>
            {editing ? editing.subtitle : formatDuration(secondsBetween(workout.startedAt, now))}
          </ThemedText>
        </WorkoutDetailsButton>
        {editing ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Done editing" hitSlop={8} onPress={editing.onDone}>
            <ThemedText type="smallBold" style={{ color: colors.success }}>
              Done
            </ThemedText>
          </Pressable>
        ) : (
          <>
            <Pressable accessibilityRole="button" hitSlop={8} onPress={discard}>
              <ThemedText type="small" themeColor="textSecondary">
                Discard
              </ThemedText>
            </Pressable>
            <Pressable accessibilityRole="button" hitSlop={8} onPress={() => finish()}>
              <ThemedText type="smallBold" style={{ color: colors.success }}>
                Finish
              </ThemedText>
            </Pressable>
          </>
        )}
      </View>
      {editing?.details}

      <ScrollView {...covered} horizontal showsHorizontalScrollIndicator={false} style={styles.chipBar} contentContainerStyle={styles.chips}>
        {workout.exercises.map((e, i) => {
          const done = e.sets.filter((s) => s.completedAt !== null).length;
          const current = i === exerciseIndex;
          return (
            <Pressable
              key={e.id}
              accessibilityRole="tab"
              accessibilityLabel={`${e.exercise.name}, ${done} of ${e.sets.length} Sets done`}
              accessibilityState={{ selected: current }}
              onPress={() => chooseExercise(e.id)}
              style={[styles.chip, { backgroundColor: current ? colors.accent : colors.backgroundElement }]}>
              <ThemedText type="smallBold" numberOfLines={1} style={[styles.chipName, current && { color: colors.onAccent }]}>
                {e.exercise.name}
              </ThemedText>
              <ThemedText type="small" style={current && { color: colors.onAccent }}>
                {done}/{e.sets.length}
              </ThemedText>
            </Pressable>
          );
        })}
        <AddExerciseButton workoutId={workout.id} onAdded={chooseExercise} />
      </ScrollView>

      {workoutExercise ? (
        <ExerciseFocus
          {...covered}
          key={workoutExercise.id}
          workoutExercise={workoutExercise}
          menu={
            <ExerciseMenu
              workoutExercise={workoutExercise}
              position={exerciseIndex}
              count={workout.exercises.length}
              onRemoved={() => {
                // Show the Exercise that took its place, or the new last one.
                const rest = workout.exercises.filter((e) => e.id !== workoutExercise.id);
                chooseExercise(rest[Math.min(exerciseIndex, rest.length - 1)]?.id ?? null);
              }}
            />
          }
          displayUnit={workout.displayUnit}
          selectedSetId={selectedSetId}
          onSelectSet={setSelectedSetId}
          onComplete={(setId) => {
            act((db) => completeSet(db, setId, new Date()));
            setSelectedSetId(null);
          }}
          onUncomplete={(setId) => act((db) => uncompleteSet(db, setId))}
          onAddSet={() => {
            const id = act((db) => addSet(db, workoutExercise.id));
            if (id) setSelectedSetId(id);
          }}
          onNextExercise={
            exerciseIndex < workout.exercises.length - 1
              ? () => chooseExercise(workout.exercises[exerciseIndex + 1].id)
              : undefined
          }
        />
      ) : (
        <View {...covered} style={styles.body}>
          <ThemedText themeColor="textSecondary">This Workout has no Exercises yet. Tap + Exercise to add one.</ThemedText>
        </View>
      )}

      {resting && workout.restEndsAt && (
        <RestTimer
          style={{ top: headerBottom, bottom: insets.bottom }}
          workout={workout}
          restEndsAt={workout.restEndsAt}
          now={now}
          currentExerciseIndex={exerciseIndex}
          onAdjust={(deltaSeconds) => act((db) => adjustRestTimer(db, workout.id, deltaSeconds, new Date()))}
          onSkip={() => act((db) => stopRestTimer(db, workout.id))}
        />
      )}
    </SafeAreaView>
  );
}

/** The current Exercise: its name, the Set being viewed, the set dots and the main button. */
function ExerciseFocus({
  workoutExercise,
  menu,
  displayUnit,
  selectedSetId,
  onSelectSet,
  onComplete,
  onUncomplete,
  onAddSet,
  onNextExercise,
  ...covered
}: CoveredByRestTimer & {
  workoutExercise: ActiveWorkoutExercise;
  /** Controls for changing the Exercise itself, shown beside its name. */
  menu: ReactNode;
  displayUnit: ActiveWorkoutView['displayUnit'];
  selectedSetId: string | null;
  onSelectSet: (setId: string | null) => void;
  onComplete: (setId: string) => void;
  onUncomplete: (setId: string) => void;
  onAddSet: () => void;
  onNextExercise?: () => void;
}) {
  const colors = useTheme();
  const { sets } = workoutExercise;
  const nextToDo = sets.findIndex((s) => s.completedAt === null);
  const selected = sets.findIndex((s) => s.id === selectedSetId);
  // The Set shown: the one picked, else the next still to do; null shows "All Sets done".
  const index = selected !== -1 ? selected : nextToDo !== -1 ? nextToDo : null;
  const set = index === null ? null : sets[index];

  // Pages are the Sets, plus "All Sets done" after the last once every Set is done.
  const lastPage = nextToDo === -1 ? sets.length : sets.length - 1;
  const page = index ?? sets.length;
  const canGo = (step: PageStep) => page + step >= 0 && page + step <= lastPage;
  const go = (step: PageStep) => onSelectSet(sets[page + step]?.id ?? null);

  return (
    <View {...covered} style={styles.body}>
      <View style={styles.exerciseTitle}>
        <ThemedText type="subtitle" accessibilityRole="header" style={styles.exerciseName}>
          {workoutExercise.exercise.name}
        </ThemedText>
        {menu}
      </View>
      {workoutExercise.notes && (
        <ThemedText type="small" themeColor="textSecondary" style={styles.exerciseName}>
          {workoutExercise.notes}
        </ThemedText>
      )}

      <SetPager canGo={canGo} onGo={go}>
        {set ? (
          <SetCard key={set.id} workoutExercise={workoutExercise} set={set} displayUnit={displayUnit} />
        ) : (
          <ThemedText type="smallBold" style={{ color: colors.success }}>
            All Sets done
          </ThemedText>
        )}
      </SetPager>

      <View style={styles.spacer} />

      <SetDots sets={sets} currentSetId={set?.id ?? null} onSelect={onSelectSet} onAdd={onAddSet} />

      {!set ? (
        onNextExercise && (
          <Pressable accessibilityRole="button" style={[styles.main, { backgroundColor: colors.accent }]} onPress={onNextExercise}>
            <ThemedText style={[styles.mainText, { color: colors.onAccent }]}>Next Exercise →</ThemedText>
          </Pressable>
        )
      ) : set.completedAt !== null ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Undo ✓"
          style={[styles.main, { backgroundColor: colors.backgroundSelected }]}
          onPress={() => onUncomplete(set.id)}>
          <ThemedText style={styles.mainText}>Undo ✓</ThemedText>
        </Pressable>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Complete Set"
          style={[styles.main, { backgroundColor: colors.success }]}
          onPress={() => onComplete(set.id)}>
          <ThemedText style={[styles.mainText, { color: colors.onSuccess }]}>✓ Complete Set</ThemedText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  headerTitle: { flex: 1 },
  clock: { fontVariant: ['tabular-nums'] },
  chipBar: { flexGrow: 0 },
  chips: { paddingHorizontal: Spacing.three, gap: Spacing.two, paddingBottom: Spacing.two },
  chip: {
    flexDirection: 'row',
    gap: Spacing.two,
    maxWidth: 200,
    borderRadius: 18,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  chipName: { flexShrink: 1 },
  body: { flex: 1, alignItems: 'center', padding: Spacing.three, gap: Spacing.two },
  exerciseTitle: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  exerciseName: { textAlign: 'center', flexShrink: 1 },
  spacer: { flex: 1 },
  main: { alignSelf: 'stretch', alignItems: 'center', paddingVertical: 18, borderRadius: 14 },
  mainText: { fontSize: 18, lineHeight: 24, fontWeight: 800 },
});
