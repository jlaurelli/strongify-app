import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** A row of mutually exclusive options, exposed to accessibility as a radio group. */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  vertical = false,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Stacks the options, for labels too long to sit side by side on a phone. */
  vertical?: boolean;
}) {
  const colors = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[styles.group, vertical && styles.vertical, { backgroundColor: colors.backgroundElement }]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[styles.option, selected && { backgroundColor: colors.backgroundSelected }]}>
            <ThemedText type={selected ? 'smallBold' : 'small'} themeColor={selected ? 'text' : 'textSecondary'}>
              {option.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', borderRadius: Spacing.two, padding: Spacing.half },
  vertical: { flexDirection: 'column' },
  option: { flex: 1, alignItems: 'center', paddingVertical: Spacing.two, borderRadius: Spacing.two - Spacing.half },
});
