import type { LoggedSet } from '../exercise';
import { newPersonalRecords, personalRecords } from '../personal-records';

const kg = (value: number) => ({ value, unit: 'kg' as const });
const lb = (value: number) => ({ value, unit: 'lb' as const });
const set = (weight: { value: number; unit: 'kg' | 'lb' }, reps: number, isWarmUp = false): LoggedSet<'weightReps'> => ({
  weight,
  reps,
  isWarmUp,
});

describe('personalRecords', () => {
  it('finds heaviest weight, best Estimated 1RM and most reps at each weight', () => {
    const records = personalRecords('weightReps', [set(kg(100), 5), set(kg(110), 1), set(kg(100), 8)]);
    expect(records).toEqual(
      expect.arrayContaining([
        { type: 'heaviestWeight', weight: kg(110), reps: 1 },
        { type: 'bestEstimated1RM', estimatedKg: expect.closeTo(126.667, 3), weight: kg(100), reps: 8 },
        { type: 'mostRepsAtWeight', weight: kg(100), reps: 8 },
        { type: 'mostRepsAtWeight', weight: kg(110), reps: 1 },
      ]),
    );
    expect(records).toHaveLength(4);
  });

  it('ignores Warm-up Sets', () => {
    expect(personalRecords('weightReps', [set(kg(140), 1, true)])).toEqual([]);
  });

  it('leaves sets above 12 reps out of the Estimated 1RM record', () => {
    const records = personalRecords('weightReps', [set(kg(60), 20)]);
    expect(records.some((r) => r.type === 'bestEstimated1RM')).toBe(false);
  });

  it('covers each Exercise Kind', () => {
    expect(personalRecords('bodyweightReps', [{ reps: 10, isWarmUp: false }, { reps: 12, isWarmUp: false }])).toEqual([
      { type: 'mostReps', reps: 12 },
    ]);
    expect(personalRecords('duration', [{ durationSeconds: 60, isWarmUp: false }])).toEqual([
      { type: 'longestHold', durationSeconds: 60 },
    ]);
    expect(personalRecords('weightedBodyweight', [{ addedLoad: kg(20), reps: 6, isWarmUp: false }])).toEqual([
      { type: 'heaviestAddedLoad', addedLoad: kg(20), reps: 6 },
      { type: 'mostRepsAtAddedLoad', addedLoad: kg(20), reps: 6 },
    ]);
  });
});

describe('newPersonalRecords', () => {
  it('reports records a Workout strictly beats', () => {
    const fresh = newPersonalRecords('weightReps', [set(kg(100), 5)], [set(kg(105), 5)]);
    expect(fresh.map((r) => r.type).sort()).toEqual(['bestEstimated1RM', 'heaviestWeight']);
  });

  it('does not report a tie', () => {
    expect(newPersonalRecords('weightReps', [set(kg(100), 5)], [set(kg(100), 5)])).toEqual([]);
  });

  it('does not let a rounded display value claim a record', () => {
    // 220 lb displays the same as 100 kg in lb, but is lighter.
    expect(newPersonalRecords('weightReps', [set(kg(100), 5)], [set(lb(220), 5)])).toEqual([]);
  });

  it('recognises a heavier lift logged in a different unit', () => {
    const fresh = newPersonalRecords('weightReps', [set(kg(100), 5)], [set(lb(225), 5)]);
    expect(fresh.map((r) => r.type)).toContain('heaviestWeight');
  });

  it('reports overall records, but not per-weight ones, the first time doing an Exercise', () => {
    const fresh = newPersonalRecords('weightReps', [], [set(kg(100), 5), set(kg(90), 8)]);
    expect(fresh.map((r) => r.type).sort()).toEqual(['bestEstimated1RM', 'heaviestWeight']);
  });

  it('treats an Exercise with only Warm-up Sets in history as done for the first time', () => {
    const fresh = newPersonalRecords('bodyweightReps', [{ reps: 5, isWarmUp: true }], [
      { reps: 10, isWarmUp: false },
    ]);
    expect(fresh).toEqual([{ type: 'mostReps', reps: 10 }]);
  });

  it('reports more reps at a weight only if that exact mass was lifted before', () => {
    const history = [set(kg(100), 5)];
    expect(newPersonalRecords('weightReps', history, [set(kg(100), 4), set(kg(90), 6)])).toEqual([]);
    expect(newPersonalRecords('weightReps', history, [set(kg(100), 6)])).toContainEqual({
      type: 'mostRepsAtWeight',
      weight: kg(100),
      reps: 6,
    });
  });

  it('reports each record once even when several Sets beat it', () => {
    const fresh = newPersonalRecords('weightReps', [set(kg(100), 1)], [set(kg(105), 1), set(kg(110), 1)]);
    expect(fresh.filter((r) => r.type === 'heaviestWeight')).toEqual([
      { type: 'heaviestWeight', weight: kg(110), reps: 1 },
    ]);
  });
});
