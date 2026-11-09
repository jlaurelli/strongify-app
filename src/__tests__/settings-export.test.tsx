import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import { updateSettings } from '@/db/settings';
import { createSeededTestDatabase } from '@/db/testing/test-database';
import { addExerciseToWorkout, completeSet, getWorkout, logPastWorkout, updateSet } from '@/db/workouts';
import { renderApp } from '@/testing/render-app';

/** The file the app last handed to the share sheet, with the options it passed. */
function sharedFile() {
  const [uri, options] = jest.mocked(Sharing.shareAsync).mock.lastCall!;
  return { uri, options, text: new File(uri).textSync() };
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: new Date(2026, 10, 9, 12, 0) });
});

describe('Settings exports', () => {
  it('exports a JSON backup and opens the share sheet with it', async () => {
    const db = createSeededTestDatabase();
    updateSettings(db, { displayUnit: 'lb' });
    await renderApp(db, '/settings');

    await fireEvent.press(screen.getByRole('button', { name: 'Export backup' }));
    await act(async () => {});

    const { uri, options, text } = sharedFile();
    expect(uri).toMatch(/strongify-backup-2026-11-09\.json$/);
    expect(options).toMatchObject({ mimeType: 'application/json' });
    const backup = JSON.parse(text);
    expect(backup).toMatchObject({ format: 'strongify-backup', version: 1, settings: { displayUnit: 'lb' } });
    expect(backup.exercises.length).toBeGreaterThan(0);
  });

  it('exports completed Sets as CSV and opens the share sheet with it', async () => {
    const db = createSeededTestDatabase();
    const workoutId = logPastWorkout(db, {
      name: 'Bench day',
      startedAt: new Date(2026, 10, 2, 9),
      finishedAt: new Date(2026, 10, 2, 10),
    });
    addExerciseToWorkout(db, workoutId, 'bench-press-barbell');
    const setId = getWorkout(db, workoutId).exercises[0].sets[0].id;
    updateSet(db, setId, { load: 100, reps: 5 });
    completeSet(db, setId, new Date(2026, 10, 2, 9, 5));
    await renderApp(db, '/settings');

    await fireEvent.press(screen.getByRole('button', { name: 'Export Sets as CSV' }));
    await act(async () => {});

    const { uri, options, text } = sharedFile();
    expect(uri).toMatch(/strongify-sets-2026-11-09\.csv$/);
    expect(options).toMatchObject({ mimeType: 'text/csv' });
    expect(text.split('\r\n')).toEqual([
      'date,workout,exercise,set_number,warm_up,weight,unit,reps,duration_seconds',
      '2026-11-02,Bench day,Bench Press (Barbell),1,false,100,kg,5,',
      '',
    ]);
  });

  it('explains when the phone cannot share files', async () => {
    jest.mocked(Sharing.isAvailableAsync).mockResolvedValueOnce(false);
    const alert = jest.spyOn(Alert, 'alert');
    await renderApp(createSeededTestDatabase(), '/settings');

    await fireEvent.press(screen.getByRole('button', { name: 'Export backup' }));
    await act(async () => {});

    expect(Sharing.shareAsync).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith("Can't export", expect.stringContaining('share'));
  });
});
