import { formatDuration, formatWorkoutDuration } from '../duration';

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
