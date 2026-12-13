'use client';

/**
 * The reader's microphone, opened and closed on its own. Tilawa's `listen()` ties the two together: its
 * `stop()` also ends the session, so a pause would lose the reciter's place. Here a pause only turns the
 * microphone off and the session stays open (D-169).
 */

export interface PreparedMicrophone {
  readonly context: AudioContext;
  readonly stream: Promise<MediaStream>;
  release(): void;
}

export interface OpenMicrophone {
  readonly sampleRate: number;
  stop(): void;
}

export interface MicrophoneHandlers {
  onSamples(samples: Float32Array, sampleRate: number): void;
  /** 0 to 1, for the level meter. */
  onLevel(level: number): void;
  /** The device was unplugged, or a phone call took it. */
  onLost(): void;
}

const CONSTRAINTS: MediaStreamConstraints = {
  audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
};

// Copies the microphone to the page in blocks of about 40 ms.
const WORKLET = `registerProcessor("recite-tap", class extends AudioWorkletProcessor {
  constructor() { super(); this.block = new Float32Array(2048); this.n = 0; }
  process(inputs) {
    const c = inputs[0] && inputs[0][0];
    if (c) {
      this.block.set(c, this.n);
      this.n += c.length;
      if (this.n + c.length > this.block.length) { this.port.postMessage(this.block.slice(0, this.n)); this.n = 0; }
    }
    return true;
  }
});`;

/**
 * iOS shows the microphone prompt, and lets audio start, only while the reader's tap is fresh. Call this
 * first thing in the tap handler, before anything async (D-125). Null where the browser has no microphone API.
 */
export function prepareMicrophone(): PreparedMicrophone | null {
  if (typeof AudioContext === 'undefined' || !navigator.mediaDevices?.getUserMedia) return null;
  const context = new AudioContext();
  void context.resume().catch(() => undefined);
  const stream = navigator.mediaDevices.getUserMedia(CONSTRAINTS);
  stream.catch(() => undefined);
  let released = false;
  return {
    context,
    stream,
    release() {
      if (released) return;
      released = true;
      void stream.then(
        (s) => {
          for (const track of s.getTracks()) track.stop();
        },
        () => undefined,
      );
      void context.close().catch(() => undefined);
    },
  };
}

function levelOf(samples: Float32Array): number {
  let sum = 0;
  for (const s of samples) sum += s * s;
  const db = 10 * Math.log10(sum / samples.length + 1e-12);
  return Math.max(0, Math.min(1, (db + 55) / 45));
}

/** Streams a prepared microphone to `handlers`. Takes ownership of it: any failure releases it. */
export async function openMicrophone(
  prepared: PreparedMicrophone,
  handlers: MicrophoneHandlers,
): Promise<OpenMicrophone> {
  const { context } = prepared;
  try {
    const stream = await prepared.stream;
    if (context.state === 'suspended') await context.resume().catch(() => undefined);
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
    await context.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);

    const tap = new AudioWorkletNode(context, 'recite-tap');
    tap.port.onmessage = (event: MessageEvent<Float32Array>) => {
      handlers.onLevel(levelOf(event.data));
      handlers.onSamples(event.data, context.sampleRate);
    };
    for (const track of stream.getTracks()) track.onended = () => handlers.onLost();
    // Some browsers only run a worklet that reaches the speakers; a muted gain keeps it silent.
    const mute = context.createGain();
    mute.gain.value = 0;
    context.createMediaStreamSource(stream).connect(tap).connect(mute).connect(context.destination);

    return {
      sampleRate: context.sampleRate,
      stop() {
        tap.port.onmessage = null;
        prepared.release();
      },
    };
  } catch (error) {
    prepared.release();
    throw error;
  }
}
