import type { ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActiveWorkoutBar } from '@/components/active-workout/active-workout-bar';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** A tab screen: themed background, safe-area padding, a title, and the Active Workout bar at its foot. */
export function Screen({ title, testID, children }: { title: string; testID?: string; children?: ReactNode }) {
  const colors = useTheme();
  return (
    <SafeAreaView testID={testID} style={[styles.screen, { backgroundColor: colors.background }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="title" accessibilityRole="header">
          {title}
        </ThemedText>
        {children}
      </ScrollView>
      <ActiveWorkoutBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.four },
});
