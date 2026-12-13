import type { EngineEvent, Tilawa, TilawaSession } from '@tilawa/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MicrophoneHandlers, PreparedMicrophone } from './microphone.ts';
import { Recitation } from './recitation.ts';

const flush = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

const event = (id: string) => ({ type: 'checker', id }) as unknown as EngineEvent;

class FakeSession {
  state: TilawaSession['state'] = 'active';
  pushed: number[] = [];
  endEvents: EngineEvent[] = [];
  private listeners = new Set<(e: EngineEvent) => void>();
  subscribe(fn: (e: EngineEvent) => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  emit(e: EngineEvent) {
    for (const fn of this.listeners) fn(e);
  }
  pushAudio(samples: Float32Array) {
    this.pushed.push(samples.length);
    return Promise.resolve([]);
  }
  end() {
    for (const e of this.endEvents) this.emit(e);
    this.state = 'ended';
    return Promise.resolve(this.endEvents);
  }
  dispose() {
    this.state = 'disposed';
    this.listeners.clear();
  }
}

function setup() {
  const sessions: FakeSession[] = [];
  const mics: { handlers: MicrophoneHandlers; stopped: boolean }[] = [];
  const prepared: { released: boolean }[] = [];
  const events: string[] = [];
  const clock = { now: 0 };
  let finishLoad: (t: Tilawa) => void = () => undefined;
  let failLoad: (e: unknown) => void = () => undefined;
  const cancelLoad = vi.fn();
  let micError: Error | null = null;

  const recitation = new Recitation(
    {
      loadListener: () =>
        new Promise((resolve, reject) => {
          finishLoad = resolve;
          failLoad = reject;
        }),
      cancelLoad,
      prepareMicrophone: () => {
        const record = { released: false };
        prepared.push(record);
        const stream = micError ? Promise.reject(micError) : Promise.resolve({});
        stream.catch(() => undefined);
        return {
          context: {},
          stream,
          release: () => {
            record.released = true;
          },
        } as unknown as PreparedMicrophone;
      },
      openMicrophone: async (p, handlers) => {
        await p.stream;
        const record = { handlers, stopped: false };
        mics.push(record);
        return {
          sampleRate: 48_000,
          stop: () => {
            record.stopped = true;
          },
        };
      },
      blocked: () => null,
      now: () => clock.now,
    },
    { onEvent: (e, take) => events.push(`${take}:${(e as { id?: string }).id}`) },
  );
  const open = () => {
    const session = new FakeSession();
    sessions.push(session);
    return session as unknown as TilawaSession;
  };
  return {
    recitation,
    open,
    sessions,
    mics,
    prepared,
    events,
    clock,
    cancelLoad,
    loaded: () => finishLoad({} as Tilawa),
    failed: (e: unknown) => failLoad(e),
    denyMic: (e: Error | null) => {
      micError = e;
    },
    phase: () => recitation.getSnapshot().phase,
  };
}

describe('Recitation', () => {
  let t: ReturnType<typeof setup>;
  const listening = async () => {
    void t.recitation.start(t.open);
    await flush();
    t.loaded();
    await flush();
  };
  beforeEach(() => {
    t = setup();
  });

  it('asks for the microphone in the tap, before anything async', () => {
    void t.recitation.start(t.open);
    expect(t.prepared).toHaveLength(1);
    expect(t.phase()).toBe('loading');
  });

  it('keeps one session, its slips and its time through a pause', async () => {
    await listening();
    expect(t.phase()).toBe('listening');
    t.sessions[0]?.emit(event('a'));

    t.clock.now = 10_000;
    t.recitation.pause();
    expect(t.phase()).toBe('paused');
    expect(t.mics[0]?.stopped).toBe(true);
    // Silence flushes the words just said, whose events still arrive while paused.
    expect(t.sessions[0]?.pushed.at(-1)).toBe(57_600);
    t.sessions[0]?.emit(event('b'));

    t.clock.now = 70_000;
    void t.recitation.resume();
    expect(t.prepared).toHaveLength(2);
    await flush();
    expect(t.phase()).toBe('listening');
    expect(t.sessions).toHaveLength(1);

    t.clock.now = 75_000;
    expect(t.recitation.elapsedMs()).toBe(15_000);
    t.sessions[0]?.emit(event('c'));
    expect(t.events).toEqual(['1:a', '1:b', '1:c']);
  });

  it('reports what the session decides as it ends, then goes idle', async () => {
    await listening();
    if (t.sessions[0]) t.sessions[0].endEvents = [event('last')];
    await t.recitation.stop();
    expect(t.events).toEqual(['1:last']);
    expect(t.phase()).toBe('idle');
    expect(t.sessions[0]?.state).toBe('disposed');
  });

  it('hidden during the download: the microphone goes off, the download goes on, and it waits for a tap', async () => {
    void t.recitation.start(t.open);
    await flush();
    t.recitation.pause();
    expect(t.prepared[0]?.released).toBe(true);
    expect(t.phase()).toBe('loading');
    expect(t.cancelLoad).not.toHaveBeenCalled();
    t.loaded();
    await flush();
    expect(t.phase()).toBe('paused');
    expect(t.mics).toHaveLength(0);
    void t.recitation.resume();
    await flush();
    expect(t.phase()).toBe('listening');
    expect(t.sessions).toHaveLength(1);
  });

  it('never opens the microphone in a tab hidden while Continue was starting it', async () => {
    await listening();
    t.recitation.pause();
    void t.recitation.resume();
    t.recitation.pause();
    await flush();
    expect(t.phase()).toBe('paused');
    expect(t.mics.every((m) => m.stopped)).toBe(true);
  });

  it('stays paused, with the reason, when the microphone is refused on Continue', async () => {
    await listening();
    t.recitation.pause();
    t.denyMic(Object.assign(new Error('no'), { name: 'NotAllowedError' }));
    await t.recitation.resume();
    expect(t.recitation.getSnapshot()).toEqual({ phase: 'paused', error: 'mic-denied' });
    t.denyMic(null);
    void t.recitation.resume();
    await flush();
    expect(t.recitation.getSnapshot()).toEqual({ phase: 'listening', error: null });
  });

  it('reports a refused microphone at once, not after the download', async () => {
    t.denyMic(Object.assign(new Error('no'), { name: 'NotAllowedError' }));
    void t.recitation.start(t.open);
    await flush();
    expect(t.recitation.getSnapshot()).toEqual({ phase: 'error', error: 'mic-denied' });
  });

  it('a failed download is an error the reader can retry; leaving the page never cancels one', async () => {
    void t.recitation.start(t.open);
    await flush();
    t.failed(new TypeError('network'));
    await flush();
    expect(t.recitation.getSnapshot()).toEqual({ phase: 'error', error: 'download-failed' });

    void t.recitation.start(t.open);
    t.recitation.abandon();
    expect(t.cancelLoad).not.toHaveBeenCalled();
    expect(t.phase()).toBe('idle');
  });

  it('cancels the download only on Stop', async () => {
    void t.recitation.start(t.open);
    await t.recitation.stop();
    expect(t.cancelLoad).toHaveBeenCalledOnce();
  });

  it('opens a new session, numbered as a new take, when the paused one has died', async () => {
    await listening();
    t.recitation.pause();
    if (t.sessions[0]) t.sessions[0].state = 'ended';
    void t.recitation.resume();
    await flush();
    t.loaded();
    await flush();
    t.sessions[1]?.emit(event('x'));
    expect(t.phase()).toBe('listening');
    expect(t.events).toEqual(['2:x']);
  });

  it('moves to the next session with the microphone still open, and keeps the first one’s last events', async () => {
    await listening();
    if (t.sessions[0]) t.sessions[0].endEvents = [event('tail')];
    void t.recitation.next(t.open);
    await flush();
    t.loaded();
    await flush();
    expect(t.events).toEqual(['1:tail']);
    expect(t.mics).toHaveLength(1);
    t.mics[0]?.handlers.onSamples(new Float32Array(10), 48_000);
    expect(t.sessions[1]?.pushed).toEqual([10]);
  });
});
