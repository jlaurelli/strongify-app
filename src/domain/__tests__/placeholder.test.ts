import { completeSet, placeholderFor } from '../placeholder';

describe('placeholderFor', () => {
  it('prefers the Target Set field by field, falling back to Previous', () => {
    expect(
      placeholderFor<'weightReps'>({ reps: 5 }, { weight: { value: 100, unit: 'kg' }, reps: 6 }),
    ).toEqual({ weight: { value: 100, unit: 'kg' }, reps: 5 });
  });

  it('uses Previous when there is no Target Set', () => {
    expect(placeholderFor<'bodyweightReps'>(undefined, { reps: 12 })).toEqual({ reps: 12 });
  });

  it('is empty with no Target Set and no Previous', () => {
    expect(placeholderFor<'duration'>(undefined, undefined)).toEqual({});
  });
});

describe('completeSet', () => {
  const placeholder = { weight: { value: 100, unit: 'kg' as const }, reps: 5 };

  it('keeps an untouched pre-filled weight in its original unit', () => {
    // Shown as "220 lb", but logging it untouched must not drift to 220 lb.
    expect(completeSet('weightReps', placeholder, {}, 'lb')).toEqual(placeholder);
  });

  it('stores a typed weight in the Display Unit', () => {
    expect(completeSet('weightReps', placeholder, { weight: 225 }, 'lb')).toEqual({
      weight: { value: 225, unit: 'lb' },
      reps: 5,
    });
  });

  it('mixes typed and untouched fields', () => {
    expect(completeSet('weightReps', placeholder, { reps: 3 }, 'lb')).toEqual({
      weight: { value: 100, unit: 'kg' },
      reps: 3,
    });
  });

  it('handles Added Load for weighted bodyweight Exercises', () => {
    expect(completeSet('weightedBodyweight', { reps: 8 }, { addedLoad: 20 }, 'kg')).toEqual({
      addedLoad: { value: 20, unit: 'kg' },
      reps: 8,
    });
  });

  it('returns null while a field has neither a typed value nor a Placeholder', () => {
    expect(completeSet('weightReps', { reps: 5 }, {}, 'kg')).toBeNull();
    expect(completeSet('duration', {}, {}, 'kg')).toBeNull();
  });
});
