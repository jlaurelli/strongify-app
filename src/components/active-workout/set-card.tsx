import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { FIELDS_BY_KIND, shownValue, steppedValue, unitLabel, type SetField } from '@/components/set-fields';
import { setName, setText } from '@/components/set-text';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { removeSet, updateSet } from '@/db/workouts';
import { countSetsExcludingWarmUps } from '@/domain/set-number';
import type { Weight, WeightUnit } from '@/domain/weight';
import { useAction } from '@/hooks/use-action';
import type { ActiveSet, ActiveWorkoutExercise } from '@/hooks/use-active-workout';
import { useTheme } from '@/hooks/use-theme';

import { SetFieldInput } from './set-field-input';
import { isTouched, markTouched } from './touched-fields';

/** One Set of the current Exercise: its label, Previous, an input per field, and Set-level actions. */
export function SetCard({
  workoutExercise,
  set,
  displayUnit,
}: {
  workoutExercise: ActiveWorkoutExercise;
  set: ActiveSet;
  displayUnit: WeightUnit;
}) {
  const colors = useTheme();
  const act = useAction();
  const { kind } = workoutExercise.exercise;
  const done = set.completedAt !== null;

  const change = (field: SetField, value: number | Weight | null) => {
    markTouched(set.id, field);
    act((db) => updateSet(db, set.id, { [field]: value }));
  };

  const removeNow = () => act((db) => removeSet(db, set.id));
  const remove = () =>
    done
      ? Alert.alert('Remove this Set?', 'It has been logged. Removing it cannot be undone.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Remove Set', style: 'destructive', onPress: removeNow },
        ])
      : removeNow();

  return (
    <View style={styles.card}>
      <ThemedText type="smallBold" style={{ color: set.isWarmUp ? colors.warmUp : colors.accent }}>
        {set.isWarmUp
          ? setName(workoutExercise.sets, set.position)
          : `${setName(workoutExercise.sets, set.position)} of ${countSetsExcludingWarmUps(workoutExercise.sets)}`}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Previous: {set.previous ? setText(kind, set.previous, displayUnit) : '—'}
      </ThemedText>
      {done && (
        <ThemedText type="smallBold" style={{ color: colors.success }}>
          ✓ Logged
        </ThemedText>
      )}

      {FIELDS_BY_KIND[kind].map(({ field, label, integer }) => {
        const untouched = !done && !isTouched(set.id, field);
        return (
          <SetFieldInput
            key={`${set.id}:${field}`}
            label={label}
            unit={unitLabel(field, displayUnit)}
            value={shownValue(set.placeholder, field, displayUnit)}
            untouched={untouched}
            integer={integer}
            onChange={(value) => change(field, value)}
            onStep={(sign) => change(field, steppedValue(set.placeholder, field, sign, displayUnit))}
          />
        );
      })}

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="switch"
          accessibilityLabel="Warm-up Set"
          accessibilityState={{ checked: set.isWarmUp }}
          style={[styles.action, { backgroundColor: set.isWarmUp ? colors.warmUp : colors.backgroundElement }]}
          onPress={() => act((db) => updateSet(db, set.id, { isWarmUp: !set.isWarmUp }))}>
          <ThemedText type="small" style={set.isWarmUp && { color: colors.background }}>
            Warm-up
          </ThemedText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Remove Set"
          style={[styles.action, { backgroundColor: colors.backgroundElement }]}
          onPress={remove}>
          <ThemedText type="small">Remove Set</ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { alignSelf: 'stretch', alignItems: 'center', gap: Spacing.one },
  actions: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.two },
  action: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderRadius: Spacing.four },
});
