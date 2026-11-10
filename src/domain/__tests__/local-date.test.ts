import { localDate, localTime, parseLocalDateTime } from '../local-date';

describe('localDate', () => {
  it('is the calendar date on this phone as YYYY-MM-DD', () => {
    expect(localDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(localDate(new Date(2026, 10, 30, 0, 0))).toBe('2026-11-30');
  });
});

describe('localTime', () => {
  it('is the time of day on this phone as 24-hour HH:MM', () => {
    expect(localTime(new Date(2026, 0, 5, 7, 4))).toBe('07:04');
    expect(localTime(new Date(2026, 0, 5, 23, 59, 59))).toBe('23:59');
  });
});

describe('parseLocalDateTime', () => {
  it('reads a YYYY-MM-DD date and an H:MM or HH:MM time on this phone', () => {
    expect(parseLocalDateTime('2026-03-05', '18:30')).toEqual(new Date(2026, 2, 5, 18, 30));
    expect(parseLocalDateTime(' 2026-03-05 ', '7:05')).toEqual(new Date(2026, 2, 5, 7, 5));
  });

  it.each([
    ['2026-3-5', '18:30'],
    ['2026-02-30', '18:30'],
    ['2026-13-01', '18:30'],
    ['yesterday', '18:30'],
    ['2026-03-05', '24:00'],
    ['2026-03-05', '18:60'],
    ['2026-03-05', '6pm'],
    ['2026-03-05', ''],
  ])('refuses %s %s', (date, time) => {
    expect(parseLocalDateTime(date, time)).toBeNull();
  });
});
