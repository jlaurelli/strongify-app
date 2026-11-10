import { StyleSheet, View } from 'react-native';

import { PERSONAL_RECORD_LABELS } from '@/components/personal-record-labels';
import { repsText, weightText } from '@/components/set-text';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { formatDuration } from '@/domain/duration';
import type { PersonalRecord } from '@/domain/personal-records';
import { displayCalculatedKg, toKg, type WeightUnit } from '@/domain/weight';

/** An Exercise's current Personal Records, one row each, with values in the Display Unit. */
export function PersonalRecordsList({
  records,
  displayUnit,
}: {
  records: readonly PersonalRecord[];
  displayUnit: WeightUnit;
}) {
  if (records.length === 0) {
    return <ThemedText themeColor="textSecondary">No Personal Records yet. Complete a Set (Warm-up Sets excluded) to set one.</ThemedText>;
  }
  return (
    <View style={styles.list}>
      {inDisplayOrder(records).map((record, i) => {
        const { label, value, detail } = describe(record, displayUnit);
        const spoken = detail ? `${label}: ${value}, from ${detail}` : `${label}: ${value}`;
        return (
          <View key={`${record.type}-${i}`} accessible accessibilityLabel={spoken} style={styles.row}>
            <ThemedText style={styles.label} themeColor="textSecondary">
              {label}
            </ThemedText>
            <View style={styles.value}>
              <ThemedText type="smallBold">{value}</ThemedText>
              {detail && (
                <ThemedText type="small" themeColor="textSecondary">
                  {detail}
                </ThemedText>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const ORDER: PersonalRecord['type'][] = [
  'heaviestWeight',
  'bestEstimated1RM',
  'heaviestAddedLoad',
  'mostReps',
  'longestHold',
  'mostRepsAtWeight',
  'mostRepsAtAddedLoad',
];

/** Overall records first, then the per-weight ones from heaviest to lightest. */
function inDisplayOrder(records: readonly PersonalRecord[]): PersonalRecord[] {
  return [...records].sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type) || loadKg(b) - loadKg(a));
}

function loadKg(record: PersonalRecord): number {
  if ('weight' in record) return toKg(record.weight);
  if ('addedLoad' in record) return toKg(record.addedLoad);
  return 0;
}

function describe(record: PersonalRecord, unit: WeightUnit): { label: string; value: string; detail?: string } {
  switch (record.type) {
    case 'heaviestWeight':
      return { label: PERSONAL_RECORD_LABELS.heaviestWeight, value: `${weightText(record.weight, unit)} × ${record.reps}` };
    case 'bestEstimated1RM':
      return {
        label: PERSONAL_RECORD_LABELS.bestEstimated1RM,
        value: `${displayCalculatedKg(record.estimatedKg, unit)} ${unit}`,
        detail: `${weightText(record.weight, unit)} × ${record.reps}`,
      };
    case 'mostRepsAtWeight':
      return { label: `Most reps at ${weightText(record.weight, unit)}`, value: repsText(record.reps) };
    case 'mostReps':
      return { label: PERSONAL_RECORD_LABELS.mostReps, value: repsText(record.reps) };
    case 'heaviestAddedLoad':
      return { label: PERSONAL_RECORD_LABELS.heaviestAddedLoad, value: `+${weightText(record.addedLoad, unit)} × ${record.reps}` };
    case 'mostRepsAtAddedLoad':
      return { label: `Most reps at +${weightText(record.addedLoad, unit)}`, value: repsText(record.reps) };
    case 'longestHold':
      return { label: PERSONAL_RECORD_LABELS.longestHold, value: formatDuration(record.durationSeconds) };
    default:
      throw new Error(`Unknown Personal Record: ${record satisfies never}`);
  }
}

const styles = StyleSheet.create({
  list: { gap: Spacing.two },
  row: { flexDirection: 'row', gap: Spacing.three, alignItems: 'flex-start' },
  label: { flex: 1 },
  value: { alignItems: 'flex-end' },
});
