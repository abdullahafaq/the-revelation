import { describe, expect, it } from 'vitest';
import { heroGeometry } from './hero.ts';

describe('heroGeometry', () => {
  it('extends the painting below the hero and starts the fade inside it', () => {
    const g = heroGeometry('page', 'desktop');
    expect(g.paintHeight).toBeGreaterThan(g.heroHeight);
    expect(g.fadeStart).toBeGreaterThan(0);
    expect(g.fadeStart).toBeLessThan(g.fadeMid);
    expect(g.fadeMid).toBeLessThan(100);
  });

  it('puts the fade at 42% of the hero height', () => {
    const g = heroGeometry('page', 'mobile');
    expect((g.fadeStart / 100) * g.paintHeight).toBeCloseTo(g.heroHeight * 0.42, 0);
  });
});
