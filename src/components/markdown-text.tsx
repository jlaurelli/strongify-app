import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

/**
 * Shows a Markdown document bundled with the app, such as docs/privacy-policy.md. It understands
 * only what those documents use: `#`/`##` headings and paragraphs separated by blank lines.
 */
export function MarkdownText({ markdown }: { markdown: string }) {
  return (
    <View style={styles.document}>
      {markdown
        .split(/\n\s*\n/)
        .map((block) => block.trim().replace(/\s*\n\s*/g, ' '))
        .filter((block) => block !== '')
        .map((block, index) => {
          const heading = /^(#{1,2}) (.*)$/.exec(block);
          if (heading === null) return <ThemedText key={index}>{block}</ThemedText>;
          return (
            <ThemedText key={index} type={heading[1] === '#' ? 'title' : 'subtitle'} accessibilityRole="header">
              {heading[2]}
            </ThemedText>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  document: { gap: Spacing.two },
});
