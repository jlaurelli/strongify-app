import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * One field of a Set: a large number the lifter can type into (numeric keyboard) or step with
 * − and +. While untouched it shows the Placeholder in grey, which is what completing would log.
 */
export function SetFieldInput({
  label,
  unit,
  value,
  untouched,
  step,
  integer,
  onChange,
}: {
  label: string;
  unit: string;
  /** The value shown: the Set's own value, or its Placeholder while untouched. */
  value: number | null;
  untouched: boolean;
  step: number;
  integer: boolean;
  onChange: (value: number | null) => void;
}) {
  const colors = useTheme();
  // What the lifter is typing, kept as text so "102." survives until the next digit.
  const [draft, setDraft] = useState<string | null>(null);
  const formatted = value === null ? '' : String(value);

  const type = (text: string) => {
    setDraft(text);
    const parsed = parse(text, integer);
    if (parsed !== undefined) onChange(parsed);
  };
  const stepBy = (sign: number) => {
    setDraft(null);
    onChange(Math.max(0, round((value ?? 0) + sign * step)));
  };

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Decrease ${label}`}
        style={[styles.stepButton, { backgroundColor: colors.backgroundSelected }]}
        onPress={() => stepBy(-1)}>
        <ThemedText style={styles.stepText}>−</ThemedText>
      </Pressable>
      <View style={styles.middle}>
        <TextInput
          accessibilityLabel={label}
          keyboardType={integer ? 'number-pad' : 'decimal-pad'}
          selectTextOnFocus
          value={draft ?? (untouched ? '' : formatted)}
          placeholder={formatted || '—'}
          placeholderTextColor={colors.textPlaceholder}
          onChangeText={type}
          onBlur={() => setDraft(null)}
          style={[styles.value, { color: colors.text }]}
        />
        <ThemedText type="small" themeColor="textSecondary">
          {unit}
        </ThemedText>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Increase ${label}`}
        style={[styles.stepButton, { backgroundColor: colors.backgroundSelected }]}
        onPress={() => stepBy(1)}>
        <ThemedText style={styles.stepText}>+</ThemedText>
      </Pressable>
    </View>
  );
}

/** The typed number; null when cleared; undefined while it isn't a valid number yet. */
function parse(text: string, integer: boolean): number | null | undefined {
  const trimmed = text.trim().replace(',', '.');
  if (trimmed === '') return null;
  if (!(integer ? /^\d+$/ : /^\d+(\.\d*)?$/).test(trimmed)) return undefined;
  return Number(trimmed);
}

/** Avoids floating-point noise such as 102.49999 after stepping. */
function round(n: number): number {
  return Math.round(n * 100) / 100;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, marginVertical: Spacing.two },
  stepButton: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 30, lineHeight: 36, fontWeight: 600 },
  middle: { alignItems: 'center', minWidth: 140 },
  value: { fontSize: 48, fontWeight: 800, fontVariant: ['tabular-nums'], textAlign: 'center', minWidth: 140, padding: 0 },
});
