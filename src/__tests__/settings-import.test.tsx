import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import { exportBackup } from '@/db/backup';
import { createExercise, listExercises } from '@/db/exercises';
import { getSettings, updateSettings } from '@/db/settings';
import { createSeededTestDatabase } from '@/db/testing/test-database';
import { renderApp } from '@/testing/render-app';

const PICKED_URI = 'file:///cache/DocumentPicker/strongify-backup-2026-11-01.json';

/** The lifter picks a file with these contents in the system document picker. */
function pickFile(text: string) {
  const file = new File(PICKED_URI);
  file.create();
  file.writeSync(text);
  jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValueOnce({
    canceled: false,
    assets: [{ uri: PICKED_URI, name: 'strongify-backup-2026-11-01.json', lastModified: 0 }],
  });
}

/** A backup from another phone: lb, and a custom Exercise "Plank Hold". */
function backupFromAnotherPhone(): string {
  const other = createSeededTestDatabase();
  updateSettings(other, { displayUnit: 'lb' });
  createExercise(other, { name: 'Plank Hold', kind: 'duration' });
  return JSON.stringify(exportBackup(other, new Date(2026, 10, 1, 8, 0)));
}

/** A database with data the lifter would lose: kg, and a custom Exercise "Farmer Carry". */
function currentData() {
  const db = createSeededTestDatabase();
  createExercise(db, { name: 'Farmer Carry', kind: 'duration' });
  return db;
}

const exerciseNames = (db: ReturnType<typeof createSeededTestDatabase>) => listExercises(db).map((e) => e.name);
const beforeImportFile = () => new File(Paths.document, 'strongify-backup-before-import.json');

async function tapImport() {
  await fireEvent.press(screen.getByRole('button', { name: 'Import backup' }));
  await act(async () => {});
}

/** Taps the button labelled `label` in the alert the app last showed. */
async function tapAlertButton(alert: jest.SpyInstance<void, Parameters<typeof Alert.alert>>, label: string) {
  const button = (alert.mock.lastCall?.[2] ?? []).find((b) => b.text === label);
  if (!button) throw new Error(`No "${label}" button in the alert`);
  await act(async () => button.onPress?.());
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: new Date(2026, 10, 9, 12, 0) });
});
afterEach(() => jest.restoreAllMocks());

describe('Settings import', () => {
  it('replaces existing data with the chosen backup after the lifter confirms', async () => {
    const db = currentData();
    pickFile(backupFromAnotherPhone());
    const alert = jest.spyOn(Alert, 'alert');
    await renderApp(db, '/settings');

    await tapImport();

    expect(DocumentPicker.getDocumentAsync).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenLastCalledWith('Replace all your data?', expect.stringContaining('2026-11-01'), expect.any(Array));
    expect(exerciseNames(db)).toContain('Farmer Carry');

    await tapAlertButton(alert, 'Replace');

    expect(exerciseNames(db)).toContain('Plank Hold');
    expect(exerciseNames(db)).not.toContain('Farmer Carry');
    expect(getSettings(db).displayUnit).toBe('lb');
    expect(screen.getByRole('radio', { name: 'lb' })).toBeSelected();
    expect(alert).toHaveBeenLastCalledWith('Backup imported', expect.any(String));
    expect(beforeImportFile().exists).toBe(false);
  });

  it('changes nothing when the lifter cancels the confirmation', async () => {
    const db = currentData();
    pickFile(backupFromAnotherPhone());
    const alert = jest.spyOn(Alert, 'alert');
    await renderApp(db, '/settings');

    await tapImport();
    await tapAlertButton(alert, 'Cancel');

    expect(exerciseNames(db)).toContain('Farmer Carry');
    expect(exerciseNames(db)).not.toContain('Plank Hold');
    expect(getSettings(db).displayUnit).toBe('kg');
  });

  it('changes nothing when the lifter closes the document picker', async () => {
    const db = currentData();
    const alert = jest.spyOn(Alert, 'alert');
    await renderApp(db, '/settings');

    await tapImport();

    expect(alert).not.toHaveBeenCalled();
    expect(exerciseNames(db)).toContain('Farmer Carry');
  });

  it('rejects a file that is not a valid backup before asking, and changes nothing', async () => {
    const db = currentData();
    pickFile(backupFromAnotherPhone().replace('"version":1', '"version":7'));
    const alert = jest.spyOn(Alert, 'alert');
    await renderApp(db, '/settings');

    await tapImport();

    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenCalledWith("Can't import", expect.stringContaining('version 7'));
    expect(exerciseNames(db)).toContain('Farmer Carry');
  });

  it('keeps existing data, and a copy of it, when the import fails partway', async () => {
    const db = currentData();
    pickFile(backupFromAnotherPhone());
    const alert = jest.spyOn(Alert, 'alert');
    await renderApp(db, '/settings');
    // Simulates the phone failing mid-write, after the old data is deleted.
    db.$client.exec(`CREATE TRIGGER fail_mid_import BEFORE INSERT ON exercises BEGIN SELECT RAISE(ABORT, 'disk full'); END`);

    await tapImport();
    await tapAlertButton(alert, 'Replace');

    expect(alert).toHaveBeenLastCalledWith("Can't import", expect.stringContaining('Nothing was changed'));
    expect(exerciseNames(db)).toContain('Farmer Carry');
    expect(getSettings(db).displayUnit).toBe('kg');
    expect(JSON.parse(beforeImportFile().textSync()).exercises).toContainEqual(
      expect.objectContaining({ name: 'Farmer Carry' }),
    );
  });
});

describe('A copy left from an earlier import', () => {
  const NOTICE = 'A copy of your data from before an import is still saved.';

  /** The app was closed after saving the copy and before the import finished. */
  function leaveCopy(text: string) {
    const file = beforeImportFile();
    file.create();
    file.writeSync(text);
  }

  beforeEach(() => {
    if (beforeImportFile().exists) beforeImportFile().delete();
  });

  it('is not mentioned when there is no copy', async () => {
    await renderApp(currentData(), '/settings');
    expect(screen.queryByText(NOTICE)).toBeNull();
  });

  it('can be restored after the lifter confirms, which removes it', async () => {
    const db = currentData();
    leaveCopy(backupFromAnotherPhone());
    const alert = jest.spyOn(Alert, 'alert');
    await renderApp(db, '/settings');
    expect(screen.getByText(NOTICE)).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Restore copy' }));
    await act(async () => {});
    expect(alert).toHaveBeenLastCalledWith('Replace all your data?', expect.any(String), expect.any(Array));
    await tapAlertButton(alert, 'Replace');

    expect(exerciseNames(db)).toContain('Plank Hold');
    expect(exerciseNames(db)).not.toContain('Farmer Carry');
    expect(beforeImportFile().exists).toBe(false);
    expect(screen.queryByText(NOTICE)).toBeNull();
  });

  it('can be discarded after the lifter confirms, leaving the data as it is', async () => {
    const db = currentData();
    leaveCopy(backupFromAnotherPhone());
    const alert = jest.spyOn(Alert, 'alert');
    await renderApp(db, '/settings');

    await fireEvent.press(screen.getByRole('button', { name: 'Discard copy' }));
    expect(beforeImportFile().exists).toBe(true);
    await tapAlertButton(alert, 'Discard');

    expect(beforeImportFile().exists).toBe(false);
    expect(screen.queryByText(NOTICE)).toBeNull();
    expect(exerciseNames(db)).toContain('Farmer Carry');
  });
});
