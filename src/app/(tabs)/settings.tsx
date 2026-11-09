import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { RestTimeStepper } from '@/components/rest-time-stepper';
import { Screen } from '@/components/screen';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useRead, useReadOnTap } from '@/components/database-provider';
import { exportBackup } from '@/db/backup';
import { exportSetsCsv } from '@/db/sets-csv';
import { getSettings, updateSettings } from '@/db/settings';
import { localDate } from '@/domain/local-date';
import { useAction } from '@/hooks/use-action';
import { shareTextFile, SharingUnavailable } from '@/io/share-text-file';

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
  const read = useReadOnTap();
  const [exporting, setExporting] = useState(false);

  async function share(exportFile: () => Promise<void>) {
    setExporting(true);
    try {
      await exportFile();
    } catch (error) {
      Alert.alert(
        "Can't export",
        error instanceof SharingUnavailable
          ? "This phone can't share files."
          : `Something went wrong writing the file: ${String(error)}`,
      );
    } finally {
      setExporting(false);
    }
  }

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

      <View style={styles.section}>
        <ThemedText type="subtitle">Your data</ThemedText>
        <ActionButton
          label="Export backup"
          disabled={exporting}
          onPress={() =>
            share(() =>
              shareTextFile(
                `strongify-backup-${localDate(new Date())}.json`,
                JSON.stringify(read((db) => exportBackup(db, new Date())), null, 2),
                'application/json',
                'Export backup',
              ),
            )
          }
        />
        <ActionButton
          label="Export Sets as CSV"
          disabled={exporting}
          onPress={() =>
            share(() =>
              shareTextFile(
                `strongify-sets-${localDate(new Date())}.csv`,
                read(exportSetsCsv),
                'text/csv',
                'Export Sets as CSV',
              ),
            )
          }
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two },
});
