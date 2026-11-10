import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useRead } from '@/components/database-provider';
import { ProgressChart } from '@/components/progress-chart';
import { SegmentedControl } from '@/components/segmented-control';
import { repsText } from '@/components/set-text';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { progressSeries } from '@/db/progress';
import { formatDuration } from '@/domain/duration';
import type { ExerciseKind } from '@/domain/exercise';
import { chartRangeStart, type ChartRange } from '@/domain/progress';
import { displayCalculatedKg, type WeightUnit } from '@/domain/weight';

const RANGES: readonly { value: ChartRange; label: string }[] = [
  { value: '3m', label: '3 months' },
  { value: '1y', label: '1 year' },
  { value: 'all', label: 'All time' },
];

const BEST_TITLES: Record<ExerciseKind, string> = {
  weightReps: 'Heaviest weight',
  weightedBodyweight: 'Heaviest Added Load',
  bodyweightReps: 'Most reps',
  duration: 'Longest hold',
};

/** An Exercise's Estimated 1RM (weight × reps only) and best-performance charts, in the Display Unit. */
export function ProgressCharts({
  exerciseId,
  kind,
  displayUnit,
}: {
  exerciseId: string;
  kind: ExerciseKind;
  displayUnit: WeightUnit;
}) {
  const [range, setRange] = useState<ChartRange>('3m');
  const series = useRead((db) => progressSeries(db, exerciseId, { from: chartRangeStart(range, new Date()) }));

  // Masses come in kg; show them rounded in the Display Unit, and chart those same numbers.
  const mass = (kg: number) => displayCalculatedKg(kg, displayUnit);
  const massText = (value: number) => `${value} ${displayUnit}`;
  const best =
    kind === 'weightReps' || kind === 'weightedBodyweight'
      ? series.best.map((p) => ({ ...p, value: mass(p.value) }))
      : series.best;
  const bestText =
    kind === 'weightReps'
      ? massText
      : kind === 'weightedBodyweight'
        ? (value: number) => `+${massText(value)}`
        : kind === 'bodyweightReps'
          ? repsText
          : formatDuration;

  return (
    <View style={styles.section} testID="progress-charts">
      <ThemedText type="subtitle" accessibilityRole="header">
        Progress
      </ThemedText>
      <SegmentedControl label="Chart range" options={RANGES} value={range} onChange={setRange} />
      {series.estimated1RM && (
        <ProgressChart
          title="Estimated 1RM"
          points={series.estimated1RM.map((p) => ({ ...p, value: mass(p.value) }))}
          format={massText}
        />
      )}
      <ProgressChart title={BEST_TITLES[kind]} points={best} format={bestText} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two },
});
