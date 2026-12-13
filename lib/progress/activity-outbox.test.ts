import { describe, expect, it } from 'vitest';
import { ACTIVITY_RANGES_MAX, ACTIVITY_SECONDS_MAX } from './activity-limits.ts';
import { createActivityOutbox } from './activity-outbox.ts';

function outbox() {
  let day = '2026-12-13';
  return {
    box: createActivityOutbox(() => day),
    setDay: (next: string) => {
      day = next;
    },
  };
}

describe('the activity outbox', () => {
  it('merges what is added until it is taken, across surahs', () => {
    const { box } = outbox();
    box.add({ surah: 18, seconds: 10, ayahs: [1, 2] });
    box.add({ surah: 18, seconds: 5, ayahs: [3] });
    box.add({ surah: 112, seconds: 5, ayahs: [1] });
    expect(box.take()).toEqual({ day: '2026-12-13', seconds: 20, ranges: ['18:1-3', '112:1'] });
    expect(box.take()).toBeNull();
  });

  it('keeps time with no new ayah for the next one: QF refuses a batch without ranges', () => {
    const { box } = outbox();
    box.add({ surah: 18, seconds: 30, ayahs: [] });
    expect(box.ready()).toBe(false);
    expect(box.take()).toBeNull();
    box.add({ surah: 18, seconds: 2, ayahs: [4] });
    expect(box.take()).toMatchObject({ seconds: 32, ranges: ['18:4'] });
  });

  it('puts an unsaved parcel back beside what came since', () => {
    const { box } = outbox();
    box.add({ surah: 18, seconds: 10, ayahs: [1, 2] });
    const parcel = box.take();
    box.add({ surah: 18, seconds: 5, ayahs: [3] });
    if (parcel) box.putBack(parcel);
    expect(box.take()).toMatchObject({ seconds: 15, ranges: ['18:1-3'] });
  });

  it('never moves an earlier day onto today', () => {
    const { box, setDay } = outbox();
    box.add({ surah: 18, seconds: 10, ayahs: [1] });
    const parcel = box.take();
    box.add({ surah: 18, seconds: 10, ayahs: [2] });
    setDay('2026-12-14');
    if (parcel) box.putBack(parcel);
    box.add({ surah: 18, seconds: 3, ayahs: [9] });
    expect(box.take()).toEqual({ day: '2026-12-14', seconds: 3, ranges: ['18:9'] });
  });

  it('stays inside what the server accepts', () => {
    const { box } = outbox();
    const scattered = Array.from({ length: ACTIVITY_RANGES_MAX + 1 }, (_, i) => i * 2 + 1);
    box.add({ surah: 2, seconds: ACTIVITY_SECONDS_MAX + 500, ayahs: scattered });
    const first = box.take();
    expect(first?.ranges).toHaveLength(ACTIVITY_RANGES_MAX);
    expect(first?.seconds).toBe(ACTIVITY_SECONDS_MAX);
    box.add({ surah: 2, seconds: 1, ayahs: [] });
    expect(box.take()).toMatchObject({ seconds: 1, ranges: [`2:${ACTIVITY_RANGES_MAX * 2 + 1}`] });
  });
});
