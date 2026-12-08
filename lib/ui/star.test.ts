import { describe, expect, it } from 'vitest';
import { starPath } from './star.ts';

describe('starPath', () => {
  it('starts at the top point and closes after 16 points', () => {
    const path = starPath(24, 26, 20.5);
    expect(path.startsWith('M24.00 5.50')).toBe(true);
    expect(path.match(/[ML]/g)).toHaveLength(16);
    expect(path.endsWith('Z')).toBe(true);
  });
});
