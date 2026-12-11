/**
 * Coordinates recitation playback across tabs (and multiple player instances in the same tab)
 * using BroadcastChannel('rv-audio'). Feature-detected so environments without BroadcastChannel
 * silently no-op (D-129).
 */
export const AUDIO_CHANNEL_NAME = 'rv-audio';

interface AudioChannelMessage {
  type: 'playing';
  sender: string;
}

export interface AudioChannelHandle {
  notifyPlaying(): void;
  close(): void;
}

export function openAudioChannel(sender: string, onOtherPlaying: () => void): AudioChannelHandle {
  if (typeof BroadcastChannel !== 'function') {
    return {
      notifyPlaying() {},
      close() {},
    };
  }

  let channel: BroadcastChannel | null = null;
  try {
    channel = new BroadcastChannel(AUDIO_CHANNEL_NAME);
    channel.addEventListener('message', (event: MessageEvent<unknown>) => {
      const data = event.data as Partial<AudioChannelMessage> | null;
      if (data?.type === 'playing' && data.sender && data.sender !== sender) {
        onOtherPlaying();
      }
    });
  } catch {
    channel = null;
  }

  return {
    notifyPlaying() {
      try {
        channel?.postMessage({ type: 'playing', sender } satisfies AudioChannelMessage);
      } catch {
        // Channel closed or unavailable: ignore.
      }
    },
    close() {
      try {
        channel?.close();
      } catch {
        // Already closed: ignore.
      }
      channel = null;
    },
  };
}
