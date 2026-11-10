import { formatDuration, formatWorkoutDuration, secondsBetween } from '../duration';

describe('secondsBetween', () => {
  const start = new Date(2026, 10, 10, 18, 0, 0);

  it('counts whole seconds, rounding down', () => {
    expect(secondsBetween(start, new Date(start.getTime() + 90_900))).toBe(90);
  });

  it('is never negative', () => {
    expect(secondsBetween(start, new Date(start.getTime() - 5_000))).toBe(0);
  });
});

describe('formatDuration', () => {
  it.each([
    [0, '0:00'],
    [45, '0:45'],
    [180, '3:00'],
    [195, '3:15'],
    [605, '10:05'],
  ])('formats %i seconds as %s', (seconds, text) => {
    expect(formatDuration(seconds)).toBe(text);
  });
});

describe('formatWorkoutDuration', () => {
  it.each([
    [0, '0 min'],
    [59, '0 min'],
    [45 * 60, '45 min'],
    [60 * 60, '1 h'],
    [65 * 60 + 30, '1 h 5 min'],
    [2 * 3600 + 15 * 60, '2 h 15 min'],
  ])('formats %i seconds as %s', (seconds, text) => {
    expect(formatWorkoutDuration(seconds)).toBe(text);
  });
});
