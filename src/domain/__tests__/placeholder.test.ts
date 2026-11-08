import { placeholderFor } from '../placeholder';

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
