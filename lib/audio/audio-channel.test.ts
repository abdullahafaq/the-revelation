import { afterEach, describe, expect, it, vi } from 'vitest';
import { AUDIO_CHANNEL_NAME, openAudioChannel } from './audio-channel.ts';

class FakeBroadcastChannel {
  static instances = new Set<FakeBroadcastChannel>();
  readonly name: string;
  private listeners = new Set<(event: MessageEvent<unknown>) => void>();

  constructor(name: string) {
    this.name = name;
    FakeBroadcastChannel.instances.add(this);
  }

  addEventListener(_type: string, listener: (event: MessageEvent<unknown>) => void) {
    this.listeners.add(listener);
  }

  postMessage(data: unknown) {
    for (const peer of FakeBroadcastChannel.instances) {
      if (peer === this || peer.name !== this.name) continue;
      for (const listener of peer.listeners) {
        listener({ data } as MessageEvent<unknown>);
      }
    }
  }

  close() {
    this.listeners.clear();
    FakeBroadcastChannel.instances.delete(this);
  }
}

describe('openAudioChannel', () => {
  afterEach(() => {
    FakeBroadcastChannel.instances.clear();
    vi.unstubAllGlobals();
  });

  it('pauses other players on the same channel when one starts playing', () => {
    vi.stubGlobal('BroadcastChannel', FakeBroadcastChannel);
    const onPauseA = vi.fn();
    const onPauseB = vi.fn();

    const a = openAudioChannel('tab-a', onPauseA);
    const b = openAudioChannel('tab-b', onPauseB);

    a.notifyPlaying();
    expect(onPauseA).not.toHaveBeenCalled();
    expect(onPauseB).toHaveBeenCalledTimes(1);

    expect([...FakeBroadcastChannel.instances][0]?.name).toBe(AUDIO_CHANNEL_NAME);
    a.close();
    b.close();
  });

  it('silently does nothing when BroadcastChannel is unsupported', () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    const onPause = vi.fn();
    const handle = openAudioChannel('tab-a', onPause);
    expect(() => handle.notifyPlaying()).not.toThrow();
    expect(() => handle.close()).not.toThrow();
    expect(onPause).not.toHaveBeenCalled();
  });
});
