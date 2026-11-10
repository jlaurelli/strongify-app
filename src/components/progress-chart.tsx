import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const HEIGHT = 140;
const PAD = 8;

/**
 * A line chart of one value per Workout, oldest first, with `values` already in the Display
 * Unit. Screen readers (and tests) get a summary of the first, last and best values.
 */
export function ProgressChart({
  title,
  points,
  format,
}: {
  title: string;
  points: readonly { date: Date; value: number }[];
  format: (value: number) => string;
}) {
  const colors = useTheme();
  const window = useWindowDimensions();
  const [width, setWidth] = useState(window.width - 2 * Spacing.three);

  const summary =
    points.length === 0
      ? `${title}: no Workouts in this range`
      : `${title}: ${points.length === 1 ? '1 Workout' : `${points.length} Workouts`}, ` +
        `first ${format(points[0].value)}, last ${format(points[points.length - 1].value)}, ` +
        `best ${format(Math.max(...points.map((p) => p.value)))}`;
  const xy = plot(points, width, HEIGHT);

  return (
    <View style={styles.chart}>
      <ThemedText type="smallBold">{title}</ThemedText>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={summary}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={[styles.plot, { backgroundColor: colors.backgroundElement }]}>
        {points.length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>
            No Workouts in this range.
          </ThemedText>
        ) : (
          <Svg width={width} height={HEIGHT}>
            <Line x1={PAD} y1={HEIGHT - PAD} x2={width - PAD} y2={HEIGHT - PAD} stroke={colors.textSecondary} strokeWidth={1} />
            <Path d={xy.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`).join(' ')} stroke={colors.accent} strokeWidth={2} fill="none" />
            {xy.map(([x, y], i) => (
              <Circle key={i} cx={x} cy={y} r={3} fill={colors.accent} />
            ))}
          </Svg>
        )}
      </View>
      {points.length > 0 && (
        <View style={styles.legend}>
          <ThemedText type="small" themeColor="textSecondary">
            {format(Math.min(...points.map((p) => p.value)))} – {format(Math.max(...points.map((p) => p.value)))}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {dateText(points[0].date)} – {dateText(points[points.length - 1].date)}
          </ThemedText>
        </View>
      )}
    </View>
  );
}

/** Pixel positions: x by date, y by value, inside the padding; a flat or single-point series sits mid-height. */
function plot(points: readonly { date: Date; value: number }[], width: number, height: number): [number, number][] {
  const times = points.map((p) => p.date.getTime());
  const values = points.map((p) => p.value);
  const [t0, t1] = [Math.min(...times), Math.max(...times)];
  const [v0, v1] = [Math.min(...values), Math.max(...values)];
  return points.map((p) => [
    t1 === t0 ? width / 2 : PAD + ((p.date.getTime() - t0) / (t1 - t0)) * (width - 2 * PAD),
    v1 === v0 ? height / 2 : height - PAD - ((p.value - v0) / (v1 - v0)) * (height - 2 * PAD),
  ]);
}

function dateText(date: Date): string {
  return date.toLocaleDateString(undefined, { dateStyle: 'medium' });
}

const styles = StyleSheet.create({
  chart: { gap: Spacing.one },
  plot: { height: HEIGHT, borderRadius: Spacing.two, overflow: 'hidden', justifyContent: 'center' },
  empty: { textAlign: 'center' },
  legend: { flexDirection: 'row', justifyContent: 'space-between' },
});
