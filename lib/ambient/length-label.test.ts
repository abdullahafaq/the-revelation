import { describe, expect, it } from 'vitest';
import { lengthLabel, totalSeconds } from './length-label.ts';

const t = {
  lengthUnder: 'under 1 min',
  lengthMinutes: '{n} min',
  lengthHours: '{h} h',
  lengthHoursMinutes: '{h} h {n} min',
};

describe('lengthLabel', () => {
  it('says whole minutes, and hours once there are any', () => {
    expect(lengthLabel(15, t)).toBe('under 1 min');
    expect(lengthLabel(60, t)).toBe('1 min');
    expect(lengthLabel(444, t)).toBe('7 min');
    expect(lengthLabel(3590, t)).toBe('1 h');
    expect(lengthLabel(7264, t)).toBe('2 h 1 min');
  });
});

describe('totalSeconds', () => {
  it('adds up, and gives nothing when one is unknown', () => {
    expect(totalSeconds([15, 45])).toBe(60);
    expect(totalSeconds([15, null])).toBeNull();
    expect(totalSeconds([])).toBe(0);
  });
});
