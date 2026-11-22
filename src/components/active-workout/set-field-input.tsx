import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function SetFieldInput({
  label,
  unit,
  value,
  untouched,
  integer,
  onChange,
  onStep,
}: {
  label: string;
  unit: string;
  value: number | null;
  untouched: boolean;
  integer: boolean;
  onChange: (value: number | null) => void;
  onStep: (sign: 1 | -1) => void;
}) {
  const colors = useTheme();
  const [draft, setDraft] = useState<string | null>(null);
  const formatted = value === null ? '' : String(value);

  const type = (text: string) => {
    setDraft(text);
    const parsed = parse(text, integer);
    if (parsed !== undefined) onChange(parsed);
  };
  const stepBy = (sign: 1 | -1) => {
    setDraft(null);
    onStep(sign);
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

function parse(text: string, integer: boolean): number | null | undefined {
  const trimmed = text.trim().replace(',', '.');
  if (trimmed === '') return null;
  if (!(integer ? /^\d+$/ : /^\d+(\.\d*)?$/).test(trimmed)) return undefined;
  return Number(trimmed);
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, marginVertical: Spacing.two },
  stepButton: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 30, lineHeight: 36, fontWeight: 600 },
  middle: { alignItems: 'center', minWidth: 140 },
  value: { fontSize: 48, fontWeight: 800, fontVariant: ['tabular-nums'], textAlign: 'center', minWidth: 140, padding: 0 },
});
