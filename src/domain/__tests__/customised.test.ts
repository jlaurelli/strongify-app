import { customisedAfterLifterChange, customisedStateProblem, isCustomised } from '../customised';

describe('isCustomised', () => {
  it.each([
    [false, false, false],
    [false, true, false],
    [true, true, true],
  ] as const)('is %s for builtIn %s, customised %s', (expected, builtIn, customised) => {
    expect(isCustomised({ builtIn, customised })).toBe(expected);
  });
});

describe('customisedAfterLifterChange', () => {
  it('makes a built-in Customised and leaves a custom one not Customised', () => {
    expect(customisedAfterLifterChange({ builtIn: true })).toBe(true);
    expect(customisedAfterLifterChange({ builtIn: false })).toBe(false);
  });
});

describe('customisedStateProblem', () => {
  it.each([
    [null, false, false, false],
    [null, false, false, true],
    ['is custom but marked Customised', false, true, false],
    ['is custom but marked Customised', false, true, true],
    [null, true, false, false],
    ['is an Archived built-in but not Customised', true, false, true],
    [null, true, true, false],
    [null, true, true, true],
  ] as const)('is %s for builtIn %s, customised %s, archived %s', (expected, builtIn, customised, archived) => {
    expect(customisedStateProblem({ builtIn, customised, archived })).toBe(expected);
  });
});
