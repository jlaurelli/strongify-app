import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { setName, setText } from '@/components/set-text';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { formatDuration, secondsBetween } from '@/domain/duration';
import type { ActiveSet, ActiveWorkoutExercise, ActiveWorkoutView } from '@/hooks/use-active-workout';
import { useTheme } from '@/hooks/use-theme';


/** Accessibility props for the parts of the Active Workout the running Rest Timer covers. */
export type CoveredByRestTimer = {
  accessibilityElementsHidden?: boolean;
  importantForAccessibility?: 'no-hide-descendants';
};

/** Seconds of rest left at `now`; 0 when no Rest Timer is running. Worked out from the stored end time. */
export function restSecondsLeft(restEndsAt: Date | null, now: Date): number {
  return restEndsAt === null ? 0 : secondsBetween(now, restEndsAt);
}

/**
 * The running Rest Timer, taking over the Active Workout below its header: a large countdown
 * with a progress bar, −15 s and +15 s, a preview of the next Set to do, and Skip Rest.
 */
export function RestTimer({
  style,
  workout,
  restEndsAt,
  now,
  currentExerciseIndex,
  onAdjust,
  onSkip,
}: {
  /** Where the overlay sits: its top and bottom within the Active Workout screen. */
  style: StyleProp<ViewStyle>;
  workout: ActiveWorkoutView;
  restEndsAt: Date;
  now: Date;
  currentExerciseIndex: number;
  onAdjust: (deltaSeconds: number) => void;
  onSkip: () => void;
}) {
  const colors = useTheme();
  const left = restSecondsLeft(restEndsAt, now);
  const clock = formatDuration(left);
  // The timer started when the latest Set was completed; ±15 s moves only its end.
  const startedAt = latestCompletion(workout);
  const total = startedAt ? secondsBetween(startedAt, restEndsAt) : left;
  const progress = total > 0 ? Math.min(1, left / total) : 0;
  const upNext = nextSetToDo(workout.exercises, currentExerciseIndex);

  return (
    <View style={[styles.overlay, { backgroundColor: colors.background }, style]}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        Rest
      </ThemedText>
      <ThemedText accessibilityLabel={`Rest Timer, ${clock} left`} style={styles.time}>
        {clock}
      </ThemedText>
      <View style={[styles.track, { backgroundColor: colors.backgroundSelected }]}>
        <View style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: colors.accent }]} />
      </View>
      <View style={styles.adjust}>
        <AdjustButton label="−15 s" accessibilityLabel="Rest 15 seconds less" onPress={() => onAdjust(-15)} />
        <AdjustButton label="+15 s" accessibilityLabel="Rest 15 seconds more" onPress={() => onAdjust(15)} />
      </View>
      {upNext && (
        <ThemedText themeColor="textSecondary" style={styles.upNext}>
          Up next: {upNext.workoutExercise.exercise.name}, {setName(upNext.workoutExercise.sets, upNext.index)}
          {'\n'}
          {setText(upNext.workoutExercise.exercise.kind, upNext.set.placeholder, workout.displayUnit)}
        </ThemedText>
      )}
      <Pressable accessibilityRole="button" style={[styles.skip, { backgroundColor: colors.success }]} onPress={onSkip}>
        <ThemedText style={[styles.skipText, { color: colors.onSuccess }]}>Skip Rest</ThemedText>
      </Pressable>
    </View>
  );
}

function AdjustButton({
  label,
  accessibilityLabel,
  onPress,
}: {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const colors = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[styles.adjustButton, { backgroundColor: colors.backgroundSelected }]}
      onPress={onPress}>
      <ThemedText style={styles.adjustText}>{label}</ThemedText>
    </Pressable>
  );
}

function latestCompletion(workout: ActiveWorkoutView): Date | null {
  let latest: Date | null = null;
  for (const workoutExercise of workout.exercises) {
    for (const set of workoutExercise.sets) {
      if (set.completedAt && (!latest || set.completedAt > latest)) latest = set.completedAt;
    }
  }
  return latest;
}

/** The next Set still to do: in the current Exercise first, then the ones after it, then those before. */
function nextSetToDo(
  exercises: ActiveWorkoutExercise[],
  from: number,
): { workoutExercise: ActiveWorkoutExercise; set: ActiveSet; index: number } | null {
  for (let i = 0; i < exercises.length; i++) {
    const workoutExercise = exercises[(from + i) % exercises.length];
    const index = workoutExercise.sets.findIndex((s) => s.completedAt === null);
    if (index !== -1) return { workoutExercise, set: workoutExercise.sets[index], index };
  }
  return null;
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center', gap: Spacing.three, padding: Spacing.four },
  time: { fontSize: 88, lineHeight: 100, fontWeight: 800, fontVariant: ['tabular-nums'] },
  track: { width: '70%', height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6 },
  adjust: { flexDirection: 'row', gap: Spacing.three },
  adjustButton: { borderRadius: 12, paddingHorizontal: Spacing.four, paddingVertical: 14 },
  adjustText: { fontSize: 18, lineHeight: 24, fontWeight: 700 },
  upNext: { textAlign: 'center' },
  skip: { alignSelf: 'stretch', alignItems: 'center', paddingVertical: 18, borderRadius: 14 },
  skipText: { fontSize: 18, lineHeight: 24, fontWeight: 800 },
});
