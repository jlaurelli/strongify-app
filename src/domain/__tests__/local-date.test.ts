import { localDate } from '../local-date';

describe('localDate', () => {
  it('is the calendar date on this phone as YYYY-MM-DD', () => {
    expect(localDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(localDate(new Date(2026, 10, 30, 0, 0))).toBe('2026-11-30');
  });
});
