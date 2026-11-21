import { Stack } from 'expo-router';

import { MarkdownText } from '@/components/markdown-text';
import { Screen } from '@/components/screen';
import { useTheme } from '@/hooks/use-theme';

// docs/privacy-policy.md is the one copy of the policy; it is bundled into the app as a string.
import policy from '../../docs/privacy-policy.md';

/** The policy's own `# Privacy Policy` heading is left out, because the header shows the title. */
const body = policy.replace(/^# .*\n/, '');

export default function PrivacyPolicyScreen() {
  const colors = useTheme();
  return (
    <Screen testID="privacy-policy-screen">
      <Stack.Screen
        options={{
          headerShown: true,
          title: 'Privacy Policy',
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
        }}
      />
      <MarkdownText markdown={body} />
    </Screen>
  );
}
