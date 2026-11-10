import { countSetsExcludingWarmUps, setNumbers } from '../set-number';

const warmUp = { isWarmUp: true };
const set = { isWarmUp: false };

describe('setNumbers', () => {
  it('numbers Sets in order when there are no Warm-up Sets', () => {
    expect(setNumbers([set, set, set])).toEqual([1, 2, 3]);
  });

  it('numbers Warm-up Sets among themselves and other Sets without them', () => {
    expect(setNumbers([warmUp, warmUp, set, set, warmUp])).toEqual([1, 2, 1, 2, 3]);
  });
});

describe('countSetsExcludingWarmUps', () => {
  it('leaves out Warm-up Sets', () => {
    expect(countSetsExcludingWarmUps([warmUp, set, set])).toBe(2);
  });
});
