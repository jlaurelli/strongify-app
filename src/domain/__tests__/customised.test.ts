import { isCustomised, isValidCustomisedState } from '../customised';

describe('isCustomised', () => {
  it.each([
    [false, false, false],
    [false, true, false],
    [true, true, true],
  ] as const)('is %s for builtIn %s, customised %s', (expected, builtIn, customised) => {
    expect(isCustomised({ builtIn, customised })).toBe(expected);
  });
});

describe('isValidCustomisedState', () => {
  it.each([
    [true, false, false, false],
    [true, false, false, true],
    [false, false, true, false],
    [false, false, true, true],
    [true, true, false, false],
    [false, true, false, true],
    [true, true, true, false],
    [true, true, true, true],
  ] as const)('is %s for builtIn %s, customised %s, archived %s', (expected, builtIn, customised, archived) => {
    expect(isValidCustomisedState({ builtIn, customised, archived })).toBe(expected);
  });
});
