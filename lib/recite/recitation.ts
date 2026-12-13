import type { EngineEvent, Tilawa, TilawaSession } from '@tilawa/core';
import { classifyReciteError } from './errors.ts';
import type { MicrophoneHandlers, OpenMicrophone, PreparedMicrophone } from './microphone.ts';
import type { ReciteErrorKind } from './types.ts';

export type RecitationPhase = 'idle' | 'loading' | 'listening' | 'paused' | 'error';

export interface RecitationSnapshot {
  phase: RecitationPhase;
  /** With phase 'error' the recitation never began. With 'paused', only turning the mic back on failed. */
  error: ReciteErrorKind | null;
}

/** Starts Tilawa's session: the whole passage, or free recitation. */
export type OpenSession = (tilawa: Tilawa) => TilawaSession;

export interface RecitationDeps {
  loadListener(): Promise<Tilawa>;
  cancelLoad(): void;
  prepareMicrophone(): PreparedMicrophone | null;
  openMicrophone(prepared: PreparedMicrophone, handlers: MicrophoneHandlers): Promise<OpenMicrophone>;
  /** Null when this browser and page can listen; otherwise why not. */
  blocked(): ReciteErrorKind | null;
  now(): number;
}

export interface RecitationHandlers {
  /** `take` counts the sessions inside one recitation: event ids are only unique within a take. */
  onEvent(event: EngineEvent, take: number): void;
  onLevel?(level: number): void;
}

/** Silence played into a paused session, so the words just said leave the model instead of waiting in it. */
const PAUSE_SILENCE_S = 1.2;
/** A slow phone may still be working through audio at Stop; past this the results show without it. */
const END_TIMEOUT_MS = 6000;

/**
 * One recitation from Start to Stop, however often it is paused. Pausing turns the microphone off and keeps
 * Tilawa's session, so the place, the slips, the finished ayahs and the time carry on from where they were.
 */
export class Recitation {
  private snapshot: RecitationSnapshot = { phase: 'idle', error: null };
  private readonly subscribers = new Set<() => void>();
  private session: TilawaSession | null = null;
  private open: OpenSession | null = null;
  private mic: OpenMicrophone | null = null;
  private prepared: PreparedMicrophone | null = null;
  /** Grows with every start and stop, so an async step that finishes late knows it is no longer wanted. */
  private run = 0;
  /** Grows with every pause and continue, for the same reason. */
  private micRun = 0;
  private take = 0;
  private elapsedBefore = 0;
  private listeningSince: number | null = null;

  constructor(
    private readonly deps: RecitationDeps,
    private readonly handlers: RecitationHandlers,
  ) {}

  getSnapshot = (): RecitationSnapshot => this.snapshot;

  subscribe = (notify: () => void): (() => void) => {
    this.subscribers.add(notify);
    return () => this.subscribers.delete(notify);
  };

  /** Time spent listening, without the pauses. */
  elapsedMs(): number {
    return this.elapsedBefore + (this.listeningSince === null ? 0 : this.deps.now() - this.listeningSince);
  }

  /** Call synchronously in the tap: the microphone is asked for before anything else (D-125). */
  async start(open: OpenSession): Promise<void> {
    const blocked = this.deps.blocked();
    const prepared = blocked ? null : this.deps.prepareMicrophone();
    this.abandon();
    const run = ++this.run;
    this.take = 0;
    this.elapsedBefore = 0;
    this.open = open;
    if (blocked || !prepared) {
      this.set('error', blocked ?? 'mic-unavailable');
      return;
    }
    this.prepared = prepared;
    this.set('loading');
    try {
      // A refused microphone is reported at once, not after the whole download.
      const refused = prepared.stream.then(() => new Promise<never>(() => undefined));
      const tilawa = await Promise.race([this.deps.loadListener(), refused]);
      if (run !== this.run) return;
      this.attach(open(tilawa));
      // The tab was hidden during the download: the microphone is already off, so wait for a tap.
      if (this.prepared === null) this.set('paused');
      else await this.listen(this.prepared);
    } catch (error) {
      prepared.release();
      if (run !== this.run) return;
      // Hiding the tab just as the microphone opened closes it too. Not an error: wait for a tap.
      if (this.prepared === null && this.session) {
        this.set('paused');
        return;
      }
      this.prepared = null;
      const cancelled = error instanceof DOMException && error.name === 'AbortError';
      if (cancelled) this.set('idle');
      else this.set('error', classifyReciteError(error));
    }
  }

  /** Microphone off now. While it is still opening, or the download runs, it is released before it starts. */
  pause(): void {
    if (this.snapshot.phase !== 'listening') {
      this.micRun++;
      this.prepared?.release();
      this.prepared = null;
      return;
    }
    this.micRun++;
    this.stopClock();
    const rate = this.mic?.sampleRate ?? 16_000;
    this.closeMic();
    this.push(new Float32Array(Math.round(rate * PAUSE_SILENCE_S)), rate);
    this.set('paused');
  }

  /** Call synchronously in the tap, like `start`. */
  async resume(): Promise<void> {
    if (this.snapshot.phase !== 'paused' || this.prepared) return;
    const prepared = this.deps.prepareMicrophone();
    if (!prepared) {
      this.set('paused', 'mic-unavailable');
      return;
    }
    this.prepared = prepared;
    const run = this.run;
    const micRun = ++this.micRun;
    try {
      if (this.session?.state !== 'active' && this.open) {
        const tilawa = await this.deps.loadListener();
        if (run !== this.run || micRun !== this.micRun) return;
        this.attach(this.open(tilawa));
      }
      await this.listen(prepared);
    } catch (error) {
      prepared.release();
      if (micRun !== this.micRun || run !== this.run) return;
      this.prepared = null;
      this.set('paused', classifyReciteError(error));
    }
  }

  /** Moves on to another session (the next surah of a passage) with the microphone still open. */
  async next(open: OpenSession): Promise<void> {
    const run = this.run;
    const tilawa = await this.deps.loadListener();
    if (run !== this.run) return;
    const finished = this.session;
    this.open = open;
    this.attach(open(tilawa));
    if (finished) await this.finish(finished);
  }

  /** Ends the recitation. Resolves once every word and slip already said has been reported. */
  async stop(): Promise<void> {
    const { phase } = this.snapshot;
    if (phase === 'loading') this.deps.cancelLoad();
    this.run++;
    this.stopClock();
    this.closeMic();
    const session = this.session;
    this.session = null;
    this.open = null;
    if (session) await this.finish(session);
    this.set('idle');
  }

  /** The page is going away: microphone off and nothing more reported. The shared listener stays loaded. */
  abandon(): void {
    this.run++;
    this.stopClock();
    this.closeMic();
    this.session?.dispose();
    this.session = null;
    this.open = null;
    this.set('idle');
  }

  private attach(session: TilawaSession): void {
    const take = ++this.take;
    this.session = session;
    session.subscribe((event) => this.handlers.onEvent(event, take));
  }

  private async listen(prepared: PreparedMicrophone): Promise<void> {
    const run = this.run;
    const micRun = this.micRun;
    const mic = await this.deps.openMicrophone(prepared, {
      onSamples: (samples, rate) => this.push(samples, rate),
      onLevel: (level) => this.handlers.onLevel?.(level),
      onLost: () => this.pause(),
    });
    // Stopped, paused or hidden while the microphone was opening.
    if (run !== this.run || micRun !== this.micRun) {
      mic.stop();
      if (run === this.run && this.snapshot.phase === 'loading') this.set('paused');
      return;
    }
    this.mic = mic;
    this.prepared = null;
    this.listeningSince = this.deps.now();
    this.set('listening');
  }

  private push(samples: Float32Array, rate: number): void {
    const { session } = this;
    if (session?.state !== 'active') return;
    session.pushAudio(samples, rate).catch(() => {
      // The model failed on this audio, which ends the session. Pause: Continue opens a new one.
      if (this.session === session && session.state !== 'active') this.pause();
    });
  }

  private async finish(session: TilawaSession): Promise<void> {
    const ended = session.end().catch(() => undefined);
    await Promise.race([ended, new Promise((resolve) => setTimeout(resolve, END_TIMEOUT_MS))]);
    session.dispose();
  }

  private closeMic(): void {
    this.prepared?.release();
    this.prepared = null;
    this.mic?.stop();
    this.mic = null;
    this.handlers.onLevel?.(0);
  }

  private stopClock(): void {
    this.elapsedBefore = this.elapsedMs();
    this.listeningSince = null;
  }

  private set(phase: RecitationPhase, error: ReciteErrorKind | null = null): void {
    if (this.snapshot.phase === phase && this.snapshot.error === error) return;
    this.snapshot = { phase, error };
    for (const notify of this.subscribers) notify();
  }
}
