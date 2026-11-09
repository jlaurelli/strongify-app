import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActiveWorkoutBar } from '@/components/active-workout/active-workout-bar';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * A screen: themed background, safe-area padding and a title. Screens inside a Stack leave out
 * `title`, because the Stack header shows it and sits in the safe area instead.
 * `scroll={false}` is for screens whose content scrolls itself, such as a long list.
 * The Active Workout bar sits at its foot, which native tabs place directly above the tab bar.
 */
export function Screen({
  title,
  testID,
  scroll = true,
  children,
}: {
  title?: string;
  testID?: string;
  scroll?: boolean;
  children?: ReactNode;
}) {
  const colors = useTheme();
  const content = (
    <>
      {title !== undefined && (
        <ThemedText type="title" accessibilityRole="header">
          {title}
        </ThemedText>
      )}
      {children}
    </>
  );
  return (
    <SafeAreaView
      testID={testID}
      style={[styles.screen, { backgroundColor: colors.background }]}
      edges={title === undefined ? [] : ['top']}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {content}
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.fixed]}>{content}</View>
      )}
      <ActiveWorkoutBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.four },
  fixed: { flex: 1, paddingBottom: 0 },
});
