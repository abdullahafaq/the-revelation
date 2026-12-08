/** The ratio of the inner to the outer radius that gives the boards' 8-point star (rvStarPath). */
const INNER_RATIO = 0.7654;
const POINTS = 16;

/** SVG path for the 8-point star used by the logo, verse ornaments and dividers. */
export function starPath(cx: number, cy: number, radius: number): string {
  const inner = radius * INNER_RATIO;
  const commands: string[] = [];
  for (let i = 0; i < POINTS; i++) {
    const angle = (Math.PI / 8) * i - Math.PI / 2;
    const r = i % 2 === 0 ? radius : inner;
    const x = (cx + r * Math.cos(angle)).toFixed(2);
    const y = (cy + r * Math.sin(angle)).toFixed(2);
    commands.push(`${i === 0 ? 'M' : 'L'}${x} ${y}`);
  }
  return `${commands.join(' ')} Z`;
}
