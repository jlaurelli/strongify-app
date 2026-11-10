import { chartRangeStart } from '../progress';

describe('chartRangeStart', () => {
  const now = new Date(2026, 10, 9, 14, 30);

  it('goes back 3 calendar months or 1 year from now', () => {
    expect(chartRangeStart('3m', now)).toEqual(new Date(2026, 7, 9, 14, 30));
    expect(chartRangeStart('1y', now)).toEqual(new Date(2025, 10, 9, 14, 30));
  });

  it('has no start for all time', () => {
    expect(chartRangeStart('all', now)).toBeNull();
  });

  it('stays in the target month when it is shorter', () => {
    expect(chartRangeStart('3m', new Date(2026, 4, 31))).toEqual(new Date(2026, 1, 28));
  });
});
