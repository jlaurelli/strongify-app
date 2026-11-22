/** @jest-environment node */
import { exportBackup } from '../backup';
import { importBackup } from '../backup-import';
import type { Database } from '../database';
import { RuleViolation } from '../errors';
import { createExercise, listExercises, removeExercise, updateExercise } from '../exercises';
import { createRoutine, listRoutines, removeRoutine, saveRoutine } from '../routines';
import { getSettings, updateSettings } from '../settings';
import { createSeededTestDatabase } from '../testing/test-database';
import {
  addExerciseToWorkout,
  addSet,
  completeSet,
  getWorkout,
  logPastWorkout,
  saveWorkoutEdits,
  setWorkoutExerciseNotes,
  startWorkout,
  updateSet,
  updateWorkout,
} from '../workouts';

const exportedAt = new Date(Date.UTC(2026, 10, 9, 12, 0));
const at = (day: number, hour: number, minute = 0) => new Date(2026, 10, day, hour, minute);

/** A lifter's data: settings, custom and edited Exercises and Routines, a past Workout and an Active Workout. */
function databaseWithHistory() {
  const db = createSeededTestDatabase();
  updateSettings(db, { theme: 'light', defaultRestSeconds: 150 });
  const plankHoldId = createExercise(db, { name: 'Plank Hold', kind: 'duration', restSeconds: 60 });
  updateExercise(db, 'bench-press-barbell', { name: 'Bench' });
  removeExercise(db, 'bench-press-dumbbell');
  createRoutine(db, {
    name: 'Upper',
    exercises: [
      { exerciseId: 'bench-press-barbell', targetSets: [{ load: { value: 225, unit: 'lb' }, reps: 5, durationSeconds: null }] },
      { exerciseId: plankHoldId, targetSets: [{ load: null, reps: null, durationSeconds: 60 }] },
    ],
  });
  removeRoutine(db, 'legs');

  const workoutId = logPastWorkout(db, { name: 'Bench day', routineId: 'push', startedAt: at(2, 9), finishedAt: at(2, 10) });
  updateWorkout(db, workoutId, { notes: 'Felt strong' });
  const workoutExerciseId = addExerciseToWorkout(db, workoutId, 'bench-press-barbell');
  setWorkoutExerciseNotes(db, workoutExerciseId, 'Seat 4');
  const firstSetId = getWorkout(db, workoutId).exercises[0].sets[0].id;
  updateSettings(db, { displayUnit: 'lb' });
  updateSet(db, firstSetId, { load: 135, reps: 10, isWarmUp: true });
  completeSet(db, firstSetId, at(2, 9, 5));
  const secondSetId = addSet(db, workoutExerciseId);
  updateSet(db, secondSetId, { load: 227.5, reps: 5 });
  completeSet(db, secondSetId, at(2, 9, 10));
  saveWorkoutEdits(db, workoutId);

  const activeId = startWorkout(db, { routineId: 'pull', now: at(3, 18) });
  const activeSetId = getWorkout(db, activeId).exercises[0].sets[0].id;
  updateSet(db, activeSetId, { load: 60, reps: 8 });
  completeSet(db, activeSetId, at(3, 18, 5));
  return db;
}

/** Exports, edits the plain JSON the way a person with a text editor might, and returns it as file text. */
function editedBackup(db: Database, edit: (backup: any) => void): string {
  const backup = JSON.parse(JSON.stringify(exportBackup(db, exportedAt)));
  edit(backup);
  return JSON.stringify(backup);
}

const byId = (records: { id: string }[], id: string): any => records.find((r) => r.id === id);
const byName = (records: { name: string }[], name: string): any => records.find((r) => r.name === name);

function importError(db: Database, text: string): RuleViolation {
  try {
    importBackup(db, text);
  } catch (error) {
    if (error instanceof RuleViolation) return error;
    throw error;
  }
  throw new Error('Expected the import to be refused');
}

describe('JSON import', () => {
  it('restores a backup so that exporting again gives an identical document', () => {
    const original = exportBackup(databaseWithHistory(), exportedAt);

    const db = createSeededTestDatabase();
    importBackup(db, JSON.stringify(original));

    expect(exportBackup(db, exportedAt)).toStrictEqual(original);
  });

  it('restores Exercises and Routines in every valid origin and Archived combination', () => {
    const db = createSeededTestDatabase();
    const archivedCustomExercise = createExercise(db, { name: 'Sled Push', kind: 'weightReps' });
    const archivedCustomRoutine = createRoutine(db, {
      name: 'Sled Day',
      exercises: [{ exerciseId: archivedCustomExercise, targetSets: [] }],
    });
    logPastWorkout(db, { name: 'Sled Day', routineId: archivedCustomRoutine, startedAt: at(2, 9), finishedAt: at(2, 10) });
    removeExercise(db, archivedCustomExercise);
    removeRoutine(db, archivedCustomRoutine);
    createExercise(db, { name: 'Plank Hold', kind: 'duration' });
    createRoutine(db, { name: 'Upper', exercises: [] });
    updateExercise(db, 'bench-press-barbell', { name: 'Bench' });
    removeExercise(db, 'plank');
    saveRoutine(db, 'push', { name: 'My Push', exercises: [] });
    removeRoutine(db, 'legs');
    const original = exportBackup(db, exportedAt);

    const restored = createSeededTestDatabase();
    importBackup(restored, JSON.stringify(original));

    expect(exportBackup(restored, exportedAt)).toStrictEqual(original);
  });

  it('restores a backup exported while a Workout was Being Edited, with only its completed Sets', () => {
    const db = databaseWithHistory();
    const editedId = logPastWorkout(db, { name: 'Leg day', routineId: 'legs', startedAt: at(1, 9), finishedAt: at(1, 10) });
    const [doneId] = getWorkout(db, editedId).exercises[0].sets.map((s) => s.id);
    updateSet(db, doneId, { load: 100, reps: 5 });
    completeSet(db, doneId, at(1, 9, 5));
    logPastWorkout(db, { name: 'Nothing done', routineId: 'push', startedAt: at(1, 12), finishedAt: at(1, 13) });
    const original = exportBackup(db, exportedAt);

    const restored = createSeededTestDatabase();
    importBackup(restored, JSON.stringify(original));

    expect(exportBackup(restored, exportedAt)).toStrictEqual(original);
    const leg = getWorkout(restored, editedId);
    expect(leg.exercises.map((e) => e.sets.map((s) => s.completedAt))).toEqual([[at(1, 9, 5)]]);
    expect(original.workouts.map((w) => w.name)).not.toContain('Nothing done');
  });

  it('restores built-ins that are missing from the backup', () => {
    const db = databaseWithHistory();
    const text = editedBackup(db, (backup) => {
      backup.exercises = backup.exercises.filter((e: { id: string }) => e.id !== 'arnold-press');
      backup.routines = backup.routines.filter((r: { id: string }) => r.id !== 'full-body');
    });

    importBackup(db, text);

    expect(listExercises(db).map((e) => e.name)).toContain('Arnold Press (Dumbbell)');
    expect(listRoutines(db).map((r) => r.name)).toContain('Full Body');
  });

  it('leaves existing data exactly as it was when writing fails partway through', () => {
    const db = databaseWithHistory();
    const before = exportBackup(db, exportedAt);
    const text = editedBackup(db, (backup) => {
      backup.settings.displayUnit = 'kg';
      backup.workouts.pop();
    });
    // Simulates the phone failing mid-write (e.g. storage full) once old data is deleted and new rows are going in.
    db.$client.exec(`CREATE TRIGGER fail_mid_import BEFORE INSERT ON sets BEGIN SELECT RAISE(ABORT, 'disk full'); END`);

    expect(() => importBackup(db, text)).toThrow('disk full');

    db.$client.exec('DROP TRIGGER fail_mid_import');
    expect(exportBackup(db, exportedAt)).toStrictEqual(before);
    expect(getSettings(db).displayUnit).toBe('lb');
  });

  describe('refuses a file that is not a valid backup, leaving existing data untouched', () => {
    const cases: [string, (db: Database) => string, RegExp][] = [
      ['a file that is not JSON', () => 'Back Squat,100,kg,5', /not JSON/],
      ['JSON that is not a backup', () => JSON.stringify([{ date: '2026-11-02' }]), /not a Strongify backup/],
      ['another app’s JSON', () => JSON.stringify({ format: 'hevy-export', version: 1 }), /not a Strongify backup/],
      ['an unknown version', (db) => editedBackup(db, (b) => (b.version = 2)), /version 2/],
      ['a missing field', (db) => editedBackup(db, (b) => delete b.exercises[0].kind), /exercises\[0\]\.kind/],
      ['a missing list', (db) => editedBackup(db, (b) => delete b.workouts), /workouts/],
      ['an unknown field', (db) => editedBackup(db, (b) => (b.routines[0].colour = 'red')), /routines\[0\]\.colour/],
      ['a bad Exercise Kind', (db) => editedBackup(db, (b) => (b.exercises[0].kind = 'cardio')), /exercises\[0\]\.kind/],
      ['a bad unit', (db) => editedBackup(db, (b) => (b.workouts[0].exercises[0].sets[0].load.unit = 'stone')), /load\.unit/],
      ['a bad theme', (db) => editedBackup(db, (b) => (b.settings.theme = 'pink')), /settings\.theme/],
      ['a number as text', (db) => editedBackup(db, (b) => (b.workouts[0].exercises[0].sets[0].reps = '5')), /sets\[0\]\.reps/],
      ['negative reps', (db) => editedBackup(db, (b) => (b.workouts[0].exercises[0].sets[0].reps = -1)), /sets\[0\]\.reps/],
      ['a bad date', (db) => editedBackup(db, (b) => (b.workouts[0].startedAt = '2 Nov 2026')), /workouts\[0\]\.startedAt/],
      [
        'a Routine using a missing Exercise',
        (db) => editedBackup(db, (b) => (b.routines[0].exercises[0].exerciseId = 'no-such-exercise')),
        /no-such-exercise/,
      ],
      [
        'a Workout using a missing Exercise',
        (db) => editedBackup(db, (b) => (b.workouts[0].exercises[0].exerciseId = 'no-such-exercise')),
        /no-such-exercise/,
      ],
      ['a Workout from a missing Routine', (db) => editedBackup(db, (b) => (b.workouts[0].routineId = 'no-such-routine')), /no-such-routine/],
      ['a repeated Exercise id', (db) => editedBackup(db, (b) => (b.exercises[1].id = b.exercises[0].id)), /exercises\[1\]\.id/],
      [
        'two active Exercises with the same name',
        (db) => editedBackup(db, (b) => (b.exercises[1].name = ` ${b.exercises[0].name.toUpperCase()} `)),
        /exercises\[1\]\.name/,
      ],
      ['an empty Exercise name', (db) => editedBackup(db, (b) => (b.exercises[0].name = '  ')), /exercises\[0\]\.name/],
      ['an empty Workout name', (db) => editedBackup(db, (b) => (b.workouts[0].name = ' ')), /workouts\[0\]\.name/],
      ['an empty Routine name', (db) => editedBackup(db, (b) => (b.routines[0].name = '')), /routines\[0\]\.name/],
      [
        'an Archived built-in Exercise that is not Customised',
        (db) => editedBackup(db, (b) => (byId(b.exercises, 'bench-press-dumbbell').customised = false)),
        /exercises\[\d+\] "Bench Press \(Dumbbell\)" is an Archived built-in but not Customised/,
      ],
      [
        'a custom Exercise marked Customised',
        (db) => editedBackup(db, (b) => (byName(b.exercises, 'Plank Hold').customised = true)),
        /exercises\[\d+\] "Plank Hold" is custom but marked Customised/,
      ],
      [
        'an Archived built-in Routine that is not Customised',
        (db) => editedBackup(db, (b) => (byId(b.routines, 'legs').customised = false)),
        /routines\[\d+\] "Legs" is an Archived built-in but not Customised/,
      ],
      [
        'a custom Routine marked Customised',
        (db) => editedBackup(db, (b) => (byName(b.routines, 'Upper').customised = true)),
        /routines\[\d+\] "Upper" is custom but marked Customised/,
      ],
      [
        'a Rest Timer on a finished Workout',
        (db) => editedBackup(db, (b) => (b.workouts[0].restEndsAt = '2026-11-02T09:03:00.000Z')),
        /workouts\[0\]\.restEndsAt/,
      ],
      [
        'a finished Workout with an incomplete Set',
        (db) => editedBackup(db, (b) => (b.workouts[0].exercises[1].sets[0].completedAt = null)),
        /workouts\[0\] "Bench day" is finished but has incomplete Sets \(workouts\[0\]\.exercises\[1\]\.sets\[0\]\)/,
      ],
      [
        'a completed weight × reps Set without reps',
        (db) => editedBackup(db, (b) => (b.workouts[0].exercises[0].sets[0].reps = null)),
        /workouts\[0\]\.exercises\[0\]\.sets\[0\]/,
      ],
      [
        'a completed bodyweight × reps Set with a load',
        (db) => editedBackup(db, (b) => (b.workouts[0].exercises[0].exerciseId = 'dip')),
        /workouts\[0\]\.exercises\[0\]\.sets\[0\]/,
      ],
      [
        'a completed duration Set with a load and no duration',
        (db) => editedBackup(db, (b) => (b.workouts[0].exercises[0].exerciseId = 'plank')),
        /workouts\[0\]\.exercises\[0\]\.sets\[0\]/,
      ],
      [
        'a completed weighted bodyweight Set without its Added Load',
        (db) =>
          editedBackup(db, (b) => {
            b.workouts[0].exercises[0].exerciseId = 'dip-weighted';
            b.workouts[0].exercises[0].sets[0].load = null;
          }),
        /workouts\[0\]\.exercises\[0\]\.sets\[0\]/,
      ],
      ['two Active Workouts', (db) => editedBackup(db, (b) => (b.workouts[0].finishedAt = null)), /Active Workout/],
      [
        'a Workout that finishes before it starts',
        (db) => editedBackup(db, (b) => (b.workouts[0].finishedAt = '2026-11-01T00:00:00.000Z')),
        /workouts\[0\]\.finishedAt/,
      ],
    ];

    it.each(cases)('%s', (_, makeFile, reason) => {
      const db = databaseWithHistory();
      const before = exportBackup(db, exportedAt);

      const error = importError(db, makeFile(db));

      expect(error.code).toBe('invalidBackup');
      expect(error.message).toMatch(reason);
      expect(exportBackup(db, exportedAt)).toStrictEqual(before);
    });
  });
});
