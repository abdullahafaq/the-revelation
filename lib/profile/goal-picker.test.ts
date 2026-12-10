import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLocalStore } from '@/lib/progress/local-store';
import { createQuranIdStore } from '@/lib/progress/quran-id-store';
import type { Goal, ProgressStore } from '@/lib/progress/types';
import { stepMonths } from './goal-flow.ts';
import { createGoalPicker, type GoalPicker } from './goal-picker.ts';

interface Sent {
  method: string;
  body: unknown;
}

type Answer = Response | (() => Promise<Response>);

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

/** Quran ID's goal route: answers each request with the next queued answer and records what was sent. */
function quranId(...answers: Answer[]) {
  const sent: Sent[] = [];
  const fetch = vi.fn(async (input: string, init?: RequestInit): Promise<Response> => {
    expect(input).toBe('/api/user/goal');
    sent.push({
      method: init?.method ?? 'GET',
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    });
    const answer = answers.shift();
    if (!answer) throw new Error('no answer queued');
    return typeof answer === 'function' ? answer() : answer;
  });
  return { fetch, sent, writes: () => sent.filter((request) => request.method !== 'GET') };
}

function deferred() {
  let resolve: (response: Response) => void = () => undefined;
  const promise = new Promise<Response>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

const at = '2026-12-01T09:00:00.000Z';
const hasGoal = (value: boolean) => json({ hasGoal: value });

function device(goal: Goal | null = null): ProgressStore {
  const store = createLocalStore(null);
  if (goal) void store.setGoal(goal);
  vi.spyOn(store, 'setGoal');
  return store;
}

async function settle() {
  await vi.advanceTimersByTimeAsync(0);
}

let picker: GoalPicker | null = null;

function open(store: ProgressStore, fetch: ReturnType<typeof quranId>['fetch'] | null): GoalPicker {
  const account = fetch ? createQuranIdStore({ local: store, fetch, onExpired: vi.fn() }) : null;
  picker = createGoalPicker({ store, account });
  return picker;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-10T12:00:00.000Z'));
});

afterEach(() => {
  picker?.dispose();
  picker = null;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('signed out', () => {
  it('saves on this device only and never asks Quran ID', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const store = device();
    const goal = open(store, null);
    await settle();

    goal.pick('juz');
    await settle();
    goal.pick('own');
    await settle();

    expect(fetch).not.toHaveBeenCalled();
    expect(await store.getGoal()).toMatchObject({ kind: 'own' });
    expect(goal.view()).toMatchObject({
      checked: 'own',
      status: 'saved-device',
      confirm: null,
      fromQuranId: false,
    });
  });
});

describe('the months stepper', () => {
  it('writes this device on every press, and Quran ID once, 800 ms after eight quick presses', async () => {
    const qf = quranId(hasGoal(true), hasGoal(true));
    const store = device({ kind: 'months', months: 6, createdAt: at });
    const goal = open(store, qf.fetch);
    await settle();

    for (let press = 0; press < 8; press += 1) {
      goal.setMonths(stepMonths(goal.view().months, 1));
      expect(await store.getGoal()).toMatchObject({ kind: 'months', months: 7 + press });
      await vi.advanceTimersByTimeAsync(100);
    }
    expect(goal.view().months).toBe(14);
    expect(store.setGoal).toHaveBeenCalledTimes(8);
    await vi.advanceTimersByTimeAsync(699);
    expect(qf.writes()).toEqual([]);

    await vi.advanceTimersByTimeAsync(1);
    expect(qf.writes()).toEqual([{ method: 'PUT', body: { kind: 'months', months: 14 } }]);
    expect(await store.getGoal()).toMatchObject({ kind: 'months', months: 14 });
    expect(goal.view().status).toBe('saved-account');
  });

  it('sends Quran ID the last value at once when the row goes away mid-pause', async () => {
    const qf = quranId(hasGoal(true), hasGoal(true));
    const store = device({ kind: 'months', months: 6, createdAt: at });
    const goal = open(store, qf.fetch);
    await settle();

    goal.setMonths(7);
    goal.setMonths(8);
    goal.setMonths(9);
    expect(await store.getGoal()).toMatchObject({ kind: 'months', months: 9 });
    goal.dispose();
    await settle();

    expect(qf.writes()).toEqual([{ method: 'PUT', body: { kind: 'months', months: 9 } }]);
    expect(await store.getGoal()).toMatchObject({ kind: 'months', months: 9 });
    await vi.advanceTimersByTimeAsync(2000);
    expect(qf.writes()).toHaveLength(1);
  });

  it('keeps months within 1 to 24', async () => {
    const store = device({ kind: 'months', months: 24, createdAt: at });
    const goal = open(store, null);
    await settle();
    goal.setMonths(25);
    goal.setMonths(0);
    expect(await store.getGoal()).toMatchObject({ months: 1 });
  });
});

describe('a failed save', () => {
  it('keeps the new choice on this device and offers Try again', async () => {
    const qf = quranId(hasGoal(false), json({ error: 'upstream' }, 502), hasGoal(true));
    const store = device({ kind: 'surah', createdAt: at });
    const goal = open(store, qf.fetch);
    await settle();

    goal.pick('juz');
    await settle();
    expect(goal.view()).toMatchObject({ status: 'failed', canRetry: true });
    expect(await store.getGoal()).toMatchObject({ kind: 'juz' });

    goal.retry();
    expect(goal.view().canRetry).toBe(false);
    await settle();
    expect(qf.writes()).toEqual([
      { method: 'PUT', body: { kind: 'juz' } },
      { method: 'PUT', body: { kind: 'juz' } },
    ]);
    expect(goal.view()).toMatchObject({ status: 'saved-account', canRetry: false });
  });

  it('offers no Try again while a confirm is open', async () => {
    const qf = quranId(hasGoal(true), json({ error: 'upstream' }, 502));
    const goal = open(device({ kind: 'surah', createdAt: at }), qf.fetch);
    await settle();

    goal.pick('juz');
    await settle();
    goal.pick('own');
    expect(goal.view()).toMatchObject({ status: 'failed', confirm: 'remove', canRetry: false });
  });

  it('says Quran ID could not take it on a goal conflict, keeping the choice here', async () => {
    const qf = quranId(hasGoal(true), json({ error: 'goal_conflict' }, 409));
    const store = device({ kind: 'surah', createdAt: at });
    const goal = open(store, qf.fetch);
    await settle();

    goal.pick('months');
    await settle();
    expect(goal.view()).toMatchObject({ status: 'conflict', canRetry: false });
    expect(await store.getGoal()).toMatchObject({ kind: 'months', months: 6 });
  });
});

describe('a goal from Quran ID on a new device', () => {
  it('shows it with nothing checked', async () => {
    const goal = open(device(), quranId(hasGoal(true)).fetch);
    await settle();
    expect(goal.view()).toMatchObject({ loaded: true, checked: null, fromQuranId: true, confirm: null });
  });

  it('saves nothing anywhere when the reader keeps it', async () => {
    const qf = quranId(hasGoal(true));
    const store = device();
    const goal = open(store, qf.fetch);
    await settle();

    goal.pick('surah');
    expect(goal.view().confirm).toBe('replace');
    goal.keep();
    await vi.advanceTimersByTimeAsync(2000);

    expect(store.setGoal).not.toHaveBeenCalled();
    expect(qf.writes()).toEqual([]);
    expect(goal.view()).toMatchObject({ checked: null, fromQuranId: true, confirm: null, status: null });
  });

  it('writes this device first, then Quran ID, when the reader replaces it', async () => {
    const qf = quranId(hasGoal(true), hasGoal(true));
    const store = device();
    const goal = open(store, qf.fetch);
    await settle();

    goal.pick('surah');
    goal.confirm();
    expect(store.setGoal).toHaveBeenCalledWith(expect.objectContaining({ kind: 'surah' }));
    expect(qf.writes()).toEqual([]);
    await settle();

    expect(qf.writes()).toEqual([{ method: 'PUT', body: { kind: 'surah' } }]);
    expect(goal.view()).toMatchObject({ checked: 'surah', fromQuranId: false, status: 'saved-account' });
  });

  it('waits for Quran ID before deciding on a pick made while it answers', async () => {
    const answer = deferred();
    const qf = quranId(() => answer.promise);
    const store = device();
    const goal = open(store, qf.fetch);
    await settle();
    expect(goal.view()).toMatchObject({ loaded: true, checked: null, fromQuranId: false, confirm: null });

    goal.pick('juz');
    await settle();
    expect(store.setGoal).not.toHaveBeenCalled();

    answer.resolve(hasGoal(true));
    await settle();
    expect(goal.view()).toMatchObject({ checked: 'juz', confirm: 'replace' });
  });

  it('saves without asking when Quran ID cannot say whether it holds a goal', async () => {
    const qf = quranId(json({ error: 'upstream' }, 502), hasGoal(true));
    const store = device();
    const goal = open(store, qf.fetch);
    await settle();

    goal.pick('juz');
    await settle();
    expect(goal.view()).toMatchObject({ confirm: null, status: 'saved-account' });
    expect(qf.writes()).toEqual([{ method: 'PUT', body: { kind: 'juz' } }]);
  });
});

describe('own pace while Quran ID holds a goal', () => {
  it('removes the Quran ID goal when the reader confirms', async () => {
    const qf = quranId(hasGoal(true), hasGoal(false));
    const store = device({ kind: 'juz', createdAt: at });
    const goal = open(store, qf.fetch);
    await settle();

    goal.pick('own');
    expect(goal.view().confirm).toBe('remove');
    goal.confirm();
    await settle();

    expect(qf.writes()).toEqual([{ method: 'DELETE', body: undefined }]);
    expect(await store.getGoal()).toMatchObject({ kind: 'own' });
    expect(goal.view()).toMatchObject({ checked: 'own', status: 'saved-account' });

    goal.pick('surah');
    goal.pick('own');
    expect(goal.view().confirm).toBeNull();
  });

  it('sets own pace on this device only when the reader keeps the goal', async () => {
    const qf = quranId(hasGoal(true));
    const store = device({ kind: 'juz', createdAt: at });
    const goal = open(store, qf.fetch);
    await settle();

    goal.pick('own');
    goal.keep();
    await settle();

    expect(qf.writes()).toEqual([]);
    expect(await store.getGoal()).toMatchObject({ kind: 'own' });
    expect(goal.view()).toMatchObject({ checked: 'own', status: 'saved-device' });
  });

  it('asks nothing when Quran ID holds no goal', async () => {
    const qf = quranId(hasGoal(false));
    const store = device({ kind: 'juz', createdAt: at });
    const goal = open(store, qf.fetch);
    await settle();

    goal.pick('own');
    await settle();
    expect(goal.view()).toMatchObject({ checked: 'own', confirm: null, status: 'saved-device' });
    expect(qf.writes()).toEqual([]);
  });
});

describe('picks while a save is in flight', () => {
  it('takes the newest on this device at once and sends only the newest after the one in flight', async () => {
    const first = deferred();
    const qf = quranId(hasGoal(false), () => first.promise, hasGoal(true));
    const store = device({ kind: 'surah', createdAt: at });
    const goal = open(store, qf.fetch);
    await settle();

    goal.pick('juz');
    await settle();
    goal.pick('months');
    goal.pick('surah');
    await settle();
    expect(await store.getGoal()).toMatchObject({ kind: 'surah' });
    expect(qf.writes()).toHaveLength(1);

    first.resolve(hasGoal(true));
    await settle();
    expect(qf.writes()).toEqual([
      { method: 'PUT', body: { kind: 'juz' } },
      { method: 'PUT', body: { kind: 'surah' } },
    ]);
    expect(goal.view().status).toBe('saved-account');
  });

  it('juz then own before the PUT answers ends in the remove confirm, never a lingering Quran ID goal', async () => {
    const put = deferred();
    const qf = quranId(hasGoal(false), () => put.promise, hasGoal(true), hasGoal(false));
    const store = device({ kind: 'surah', createdAt: at });
    const goal = open(store, qf.fetch);
    await settle();

    goal.pick('juz');
    await settle();
    goal.pick('months');
    goal.pick('own');
    await settle();
    expect(goal.view()).toMatchObject({ checked: 'own', confirm: null });

    put.resolve(hasGoal(true));
    await settle();
    expect(qf.writes()).toEqual([
      { method: 'PUT', body: { kind: 'juz' } },
      { method: 'PUT', body: { kind: 'months', months: 6 } },
    ]);
    expect(goal.view()).toMatchObject({ checked: 'own', confirm: 'remove' });

    goal.confirm();
    await settle();
    expect(qf.writes()).toEqual([
      { method: 'PUT', body: { kind: 'juz' } },
      { method: 'PUT', body: { kind: 'months', months: 6 } },
      { method: 'DELETE', body: undefined },
    ]);
    expect(await store.getGoal()).toMatchObject({ kind: 'own' });
    expect(goal.view()).toMatchObject({ checked: 'own', confirm: null, status: 'saved-account' });
  });

  it('sends a choice made in one go only once, the last', async () => {
    const qf = quranId(hasGoal(false), hasGoal(true));
    const store = device({ kind: 'surah', createdAt: at });
    const goal = open(store, qf.fetch);
    await settle();

    goal.pick('juz');
    goal.pick('months');
    await settle();
    expect(qf.writes()).toEqual([{ method: 'PUT', body: { kind: 'months', months: 6 } }]);
  });
});

/** What Quran ID's goal is after these writes: the last PUT's, or none after a DELETE. */
function accountGoal(writes: Sent[]): unknown {
  const last = writes.at(-1);
  return last?.method === 'PUT' ? last.body : null;
}

describe('after the queue drains, Quran ID holds what this device holds', () => {
  // Surah a day here, no goal there; Juz a week goes out and is held open, then Months, then Own pace.
  async function ownWhileJuzInFlight(...after: Answer[]) {
    const put = deferred();
    const qf = quranId(hasGoal(false), () => put.promise, ...after);
    const store = device({ kind: 'surah', createdAt: at });
    const goal = open(store, qf.fetch);
    await settle();
    goal.pick('juz');
    await settle();
    goal.pick('months');
    goal.pick('own');
    return { qf, store, goal, answer: () => put.resolve(hasGoal(true)) };
  }

  it('sends the months queued behind the juz when the reader goes back to months', async () => {
    const { qf, store, goal, answer } = await ownWhileJuzInFlight(hasGoal(true));
    goal.pick('months');
    answer();
    await vi.advanceTimersByTimeAsync(2000);

    expect(qf.writes()).toEqual([
      { method: 'PUT', body: { kind: 'juz' } },
      { method: 'PUT', body: { kind: 'months', months: 6 } },
    ]);
    expect(accountGoal(qf.writes())).toEqual({ kind: 'months', months: 6 });
    expect(await store.getGoal()).toMatchObject({ kind: 'months', months: 6 });
    expect(goal.view()).toMatchObject({ checked: 'months', confirm: null, status: 'saved-account' });
  });

  it('still sends the queued months when the row goes away while own pace waits', async () => {
    const { qf, store, goal, answer } = await ownWhileJuzInFlight(hasGoal(true));
    goal.dispose();
    answer();
    await vi.advanceTimersByTimeAsync(2000);

    expect(accountGoal(qf.writes())).toEqual({ kind: 'months', months: 6 });
    expect(await store.getGoal()).toMatchObject({ kind: 'months', months: 6 });
  });

  it('leaves Quran ID on the last shared choice when the reader keeps it', async () => {
    const { qf, store, goal, answer } = await ownWhileJuzInFlight(hasGoal(true));
    answer();
    await settle();
    expect(goal.view()).toMatchObject({ checked: 'own', confirm: 'remove' });

    goal.keep();
    await vi.advanceTimersByTimeAsync(2000);
    expect(accountGoal(qf.writes())).toEqual({ kind: 'months', months: 6 });
    expect(await store.getGoal()).toMatchObject({ kind: 'own' });
    expect(goal.view()).toMatchObject({ checked: 'own', status: 'saved-device' });
  });

  it('sends the stepper value at once when own pace is picked mid-pause, then asks', async () => {
    const qf = quranId(hasGoal(true), hasGoal(true));
    const store = device({ kind: 'months', months: 6, createdAt: at });
    const goal = open(store, qf.fetch);
    await settle();

    goal.setMonths(7);
    goal.setMonths(8);
    goal.pick('own');
    await settle();
    expect(qf.writes()).toEqual([{ method: 'PUT', body: { kind: 'months', months: 8 } }]);
    expect(goal.view()).toMatchObject({ checked: 'own', confirm: 'remove' });

    goal.keep();
    await vi.advanceTimersByTimeAsync(2000);
    expect(accountGoal(qf.writes())).toEqual({ kind: 'months', months: 8 });
    expect(await store.getGoal()).toMatchObject({ kind: 'own' });
  });

  it('decides nothing for a pick still waiting when the row has gone', async () => {
    // Both writes fail, so Quran ID still seems to hold no goal and own pace would save at once.
    const put = deferred();
    const qf = quranId(hasGoal(false), () => put.promise, json({ error: 'upstream' }, 502));
    const store = device({ kind: 'surah', createdAt: at });
    const goal = open(store, qf.fetch);
    await settle();
    goal.pick('juz');
    await settle();
    goal.pick('months');
    goal.pick('own');
    goal.dispose();
    put.resolve(json({ error: 'upstream' }, 502));
    await vi.advanceTimersByTimeAsync(2000);
    expect(store.setGoal).not.toHaveBeenCalledWith(expect.objectContaining({ kind: 'own' }));
  });
});
