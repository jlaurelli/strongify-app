import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { RestTimeStepper } from '@/components/rest-time-stepper';
import { OnTimeAlertsSetting } from '@/components/on-time-alerts-setting';
import { Screen } from '@/components/screen';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useRead, useReadOnTap, useWrite } from '@/components/database-provider';
import { RULE_VIOLATION_MESSAGES } from '@/components/rule-violation-message';
import { exportBackup, type Backup } from '@/db/backup';
import { importBackup, readBackup } from '@/db/backup-import';
import { RuleViolation } from '@/db/errors';
import { exportSetsCsv } from '@/db/sets-csv';
import { getSettings, updateSettings } from '@/db/settings';
import { localDate } from '@/domain/local-date';
import { useAction } from '@/hooks/use-action';
import {
  hasBeforeImportCopy,
  readBeforeImportCopy,
  removeBeforeImportCopy,
  saveBeforeImportCopy,
} from '@/io/before-import-copy';
import { pickTextFile } from '@/io/pick-text-file';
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
  // A refused setting change shows its message (useAction). The import must see every failure,
  // so it writes with useWrite, which throws, and explains the failure itself.
  const changeSetting = useAction();
  const read = useReadOnTap();
  const writeOrThrow = useWrite();
  // One file operation at a time: exporting, or reading/replacing data for an import.
  const [busy, setBusy] = useState<'exporting' | 'importing' | null>(null);
  const [copySaved, setCopySaved] = useState(hasBeforeImportCopy);

  async function share(exportFile: () => Promise<void>) {
    setBusy('exporting');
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
      setBusy(null);
    }
  }

  /** Picks a file and checks it before anything is written; only then asks to replace the data. */
  function chooseBackup() {
    return confirmReplacement(pickTextFile);
  }

  /** Offers the copy saved before an earlier import, through the same checks as any backup. */
  function restoreCopy() {
    return confirmReplacement(readBeforeImportCopy);
  }

  async function confirmReplacement(readText: () => Promise<string | null>) {
    setBusy('importing');
    try {
      const text = await readText();
      if (text === null) return;
      const backup = readBackup(text);
      Alert.alert('Replace all your data?', describeReplacement(backup), [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Replace', style: 'destructive', onPress: () => replaceWith(text) },
      ]);
    } catch (error) {
      Alert.alert("Can't import", importFailure(error));
    } finally {
      setBusy(null);
    }
  }

  function discardCopy() {
    Alert.alert('Discard the copy?', 'The copy of your data from before an import will be deleted.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          removeBeforeImportCopy();
          setCopySaved(false);
        },
      },
    ]);
  }

  /** Keeps a copy of the current data until the import (one transaction) has succeeded. */
  async function replaceWith(text: string) {
    setBusy('importing');
    try {
      await saveBeforeImportCopy(JSON.stringify(read((db) => exportBackup(db, new Date()))));
      setCopySaved(true);
      writeOrThrow((db) => importBackup(db, text));
      removeBeforeImportCopy();
      setCopySaved(false);
      Alert.alert('Backup imported', 'Your Exercises, Routines, Workouts and settings now come from the backup.');
    } catch (error) {
      Alert.alert("Can't import", importFailure(error));
    } finally {
      setBusy(null);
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
          onChange={(displayUnit) => changeSetting((db) => updateSettings(db, { displayUnit }))}
        />
      </View>

      <View style={styles.section}>
        <ThemedText type="subtitle">Theme</ThemedText>
        <SegmentedControl
          label="Theme"
          options={THEMES}
          value={settings.theme}
          onChange={(theme) => changeSetting((db) => updateSettings(db, { theme }))}
        />
      </View>

      <View style={styles.section}>
        <ThemedText type="subtitle">Default rest time</ThemedText>
        <RestTimeStepper
          seconds={settings.defaultRestSeconds}
          onChange={(defaultRestSeconds) => changeSetting((db) => updateSettings(db, { defaultRestSeconds }))}
        />
      </View>

      <OnTimeAlertsSetting />

      <View style={styles.section}>
        <ThemedText type="subtitle">Your data</ThemedText>
        <ActionButton
          label="Export backup"
          disabled={busy !== null}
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
          disabled={busy !== null}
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
        <ActionButton label="Import backup" disabled={busy !== null} destructive onPress={chooseBackup} />
        {copySaved && (
          <View style={styles.section}>
            <ThemedText themeColor="textSecondary">A copy of your data from before an import is still saved.</ThemedText>
            <ActionButton label="Restore copy" disabled={busy !== null} destructive onPress={restoreCopy} />
            <ActionButton label="Discard copy" disabled={busy !== null} onPress={discardCopy} />
          </View>
        )}
      </View>

      <View style={styles.section}>
        <ThemedText type="subtitle">About</ThemedText>
        <ThemedText>{Constants.expoConfig?.name}</ThemedText>
        <ThemedText themeColor="textSecondary">Version {Constants.expoConfig?.version}</ThemedText>
        <ActionButton label="Privacy Policy" onPress={() => router.push('/privacy-policy')} />
      </View>
    </Screen>
  );
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

function describeReplacement(backup: Backup): string {
  return (
    `This backup from ${localDate(new Date(backup.exportedAt))} has ${count(backup.exercises.length, 'Exercise')}, ` +
    `${count(backup.routines.length, 'Routine')} and ${count(backup.workouts.length, 'Workout')}. ` +
    'Everything on this phone, including any Active Workout, will be replaced by it.'
  );
}

function importFailure(error: unknown): string {
  if (error instanceof RuleViolation) return `${RULE_VIOLATION_MESSAGES[error.code]}\n\n${error.message}`;
  return `Something went wrong while importing. Nothing was changed.\n\n${String(error)}`;
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two },
});
