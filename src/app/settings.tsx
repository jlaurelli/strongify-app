import { StyleSheet, View } from 'react-native';

import { RestTimeStepper } from '@/components/rest-time-stepper';
import { Screen } from '@/components/screen';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useRead } from '@/components/database-provider';
import { getSettings, updateSettings } from '@/db/settings';
import { useAction } from '@/hooks/use-action';

const UNITS = [
  { value: 'kg', label: 'kg' },
  { value: 'lb', label: 'lb' },
] as const;

const THEMES = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'System' },
] as const;

export default function SettingsScreen() {
  const settings = useRead(getSettings);
  const write = useAction();

  return (
    <Screen title="Settings" testID="settings-screen">
      <View style={styles.section}>
        <ThemedText type="subtitle">Display Unit</ThemedText>
        <SegmentedControl
          label="Display Unit"
          options={UNITS}
          value={settings.displayUnit}
          onChange={(displayUnit) => write((db) => updateSettings(db, { displayUnit }))}
        />
      </View>

      <View style={styles.section}>
        <ThemedText type="subtitle">Theme</ThemedText>
        <SegmentedControl
          label="Theme"
          options={THEMES}
          value={settings.theme}
          onChange={(theme) => write((db) => updateSettings(db, { theme }))}
        />
      </View>

      <View style={styles.section}>
        <ThemedText type="subtitle">Default rest time</ThemedText>
        <RestTimeStepper
          seconds={settings.defaultRestSeconds}
          onChange={(defaultRestSeconds) => write((db) => updateSettings(db, { defaultRestSeconds }))}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two },
});
