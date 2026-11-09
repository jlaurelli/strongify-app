import { formatDuration } from '../duration';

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
