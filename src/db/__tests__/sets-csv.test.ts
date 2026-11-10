/** @jest-environment node */
import { createExercise } from '../exercises';
import { exportSetsCsv } from '../sets-csv';
import { updateSettings } from '../settings';
import { createSeededTestDatabase } from '../testing/test-database';
import { addExerciseToWorkout, addSet, completeSet, getWorkout, logPastWorkout, startWorkout, updateSet } from '../workouts';

const at = (day: number, hour: number, minute = 0) => new Date(2026, 10, day, hour, minute);

describe('CSV export of Sets', () => {
  it('has a header row and nothing else when no Sets are logged', () => {
    const db = createSeededTestDatabase();

    expect(exportSetsCsv(db)).toBe('date,workout,exercise,set_number,warm_up,weight,unit,reps,duration_seconds\r\n');
  });

  it('has one row per completed Set with weights as entered and set_number counting every Set of the Exercise, Warm-up Sets included, leaving out incomplete Sets', () => {
    const db = createSeededTestDatabase();
    const workoutId = logPastWorkout(db, { name: 'Bench, "heavy"', startedAt: at(2, 9), finishedAt: at(2, 10) });
    const benchId = addExerciseToWorkout(db, workoutId, 'bench-press-barbell');
    const [warmUpId] = getWorkout(db, workoutId).exercises[0].sets.map((s) => s.id);
    updateSettings(db, { displayUnit: 'lb' });
    updateSet(db, warmUpId, { load: 135, reps: 10, isWarmUp: true });
    completeSet(db, warmUpId, at(2, 9, 5));
    updateSettings(db, { displayUnit: 'kg' });
    const workSetId = addSet(db, benchId);
    updateSet(db, workSetId, { load: 102.5, reps: 5 });
    completeSet(db, workSetId, at(2, 9, 10));
    addSet(db, benchId); // never completed

    addExerciseToWorkout(db, workoutId, 'plank');
    const plankSetId = getWorkout(db, workoutId).exercises[1].sets[0].id;
    updateSet(db, plankSetId, { durationSeconds: 75 });
    completeSet(db, plankSetId, at(2, 9, 20));

    const activeId = startWorkout(db, { now: at(5, 18) });
    const dipsId = createExercise(db, { name: 'Ring Dips', kind: 'bodyweightReps' });
    addExerciseToWorkout(db, activeId, dipsId);
    const dipSetId = getWorkout(db, activeId).exercises[0].sets[0].id;
    updateSet(db, dipSetId, { reps: 12 });
    completeSet(db, dipSetId, at(5, 18, 2));

    expect(exportSetsCsv(db).split('\r\n')).toEqual([
      'date,workout,exercise,set_number,warm_up,weight,unit,reps,duration_seconds',
      '2026-11-02,"Bench, ""heavy""",Bench Press (Barbell),1,true,135,lb,10,',
      '2026-11-02,"Bench, ""heavy""",Bench Press (Barbell),2,false,102.5,kg,5,',
      '2026-11-02,"Bench, ""heavy""",Plank,1,false,,,,75',
      '2026-11-05,Evening Workout,Ring Dips,1,false,,,12,',
      '',
    ]);
  });
});
