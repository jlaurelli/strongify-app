import { isValidItemState, itemOrigin } from '../item-origin';

describe('itemOrigin', () => {
  it.each([
    ['custom', false, false],
    ['builtIn', true, false],
    ['builtInCustomised', true, true],
  ] as const)('is %s for builtIn %s, customised %s', (expected, builtIn, customised) => {
    expect(itemOrigin({ builtIn, customised })).toBe(expected);
  });
});

describe('isValidItemState', () => {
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
    expect(isValidItemState({ builtIn, customised, archived })).toBe(expected);
  });
});
