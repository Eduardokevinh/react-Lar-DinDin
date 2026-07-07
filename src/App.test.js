import { getCurrentWeekId } from './App';

describe('getCurrentWeekId', () => {
  it('should return the correct week id for the first day of the year', () => {
    const date = new Date(2023, 0, 1); // Jan 1, 2023
    expect(getCurrentWeekId(date)).toBe('2023-W1');
  });

  it('should return the correct week id for the last day of the year', () => {
    const date = new Date(2023, 11, 31); // Dec 31, 2023
    expect(getCurrentWeekId(date)).toBe('2023-W53');
  });

  it('should handle leap years correctly', () => {
    const date = new Date(2024, 11, 31); // Dec 31, 2024 (Leap year)
    expect(getCurrentWeekId(date)).toBe('2024-W53');
  });

  it('should return the correct week id for a date in the middle of the year', () => {
    const date = new Date(2023, 6, 15); // July 15, 2023
    // July 15, 2023 is day 196. Jan 1, 2023 was Sunday (0).
    // week = Math.ceil(((196 - 1) + 0 + 1) / 7) = Math.ceil(196/7) = 28
    expect(getCurrentWeekId(date)).toBe('2023-W28');
  });
});
