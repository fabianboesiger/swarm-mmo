// The player's recording session: the clip settings, the recording in progress (if any),
// the rolling buffer (if on), and the last finished clip. One instance for the game session,
// owned by App, so a recording keeps going while panels open and close; the panel and the
// recording chip subscribe to it.
//
// Mutable on purpose, like the cinematic camera: it owns browser objects (a canvas, a media
// stream, recorders) whose lifetimes do not fit React state. Only its own methods write its
// fields, and every change notifies the subscribers, which re-read through `snapshot()`.
import { ClipBuffer, ClipCompositor, StreamRecording } from "./clipRecorder";
import { CLIP_SECONDS, clipFileName, extensionFor, outputSize, pickMimeType, type Aspect } from "./clipFormat";

export interface ClipStudioHost {
  /** The map canvas, or null before it mounts. */
  mapCanvas: () => HTMLCanvasElement | null;
  /** Tell the map what is being filmed, so it draws sharp enough and frames the crop. */
  setCapture: (spec: { aspect: Aspect; outW: number } | null) => void;
  /** The caption for this frame. */
  caption: () => string | null;
  /** Short side of the clip in pixels. */
  shortSide: number;
}

export interface FinishedClip {
  blob: Blob;
  url: string;
  name: string;
}

export interface StudioSnapshot {
  aspect: Aspect;
  seconds: number;
  captions: boolean;
  buffering: boolean;
  /** When the current recording started (performance clock), or null. */
  recordingSince: number | null;
  clip: FinishedClip | null;
  /** The browser cannot record a canvas at all. */
  unsupported: boolean;
}

export class ClipStudio {
  private aspect: Aspect = "portrait";
  private seconds = CLIP_SECONDS[1];
  private captions = true;
  private compositor: ClipCompositor | null = null;
  private recording: StreamRecording | null = null;
  private buffer: ClipBuffer | null = null;
  private limitTimer: ReturnType<typeof setTimeout> | null = null;
  private clip: FinishedClip | null = null;
  private readonly mime: string | null;
  private readonly listeners = new Set<() => void>();
  private snap: StudioSnapshot;
  private host: ClipStudioHost | null = null;

  constructor() {
    this.mime = typeof MediaRecorder === "undefined" || typeof HTMLCanvasElement.prototype.captureStream !== "function"
      ? null
      : pickMimeType((t) => MediaRecorder.isTypeSupported(t));
    this.snap = this.makeSnapshot();
  }

  /** Connect to the map. Until then nothing can record. */
  attach(host: ClipStudioHost) {
    this.host = host;
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Stable between changes, for useSyncExternalStore. */
  snapshot(): StudioSnapshot {
    return this.snap;
  }

  private makeSnapshot(): StudioSnapshot {
    return {
      aspect: this.aspect,
      seconds: this.seconds,
      captions: this.captions,
      buffering: this.buffer !== null,
      recordingSince: this.recording ? this.recording.startedAt : null,
      clip: this.clip,
      unsupported: this.mime === null,
    };
  }

  private changed() {
    this.snap = this.makeSnapshot();
    for (const fn of this.listeners) fn();
  }

  /** Whether the frame is locked: a recording or the buffer is filming it. */
  private get filming(): boolean {
    return this.recording !== null || this.buffer !== null;
  }

  setAspect(a: Aspect) {
    if (this.filming || a === this.aspect) return;
    this.aspect = a;
    this.changed();
  }

  setSeconds(s: number) {
    if (this.recording) return;
    this.seconds = s;
    this.changed();
  }

  setCaptions(on: boolean) {
    this.captions = on;
    this.changed();
  }

  /** The caption to draw, honouring the setting. */
  private captionNow = () => (this.captions ? this.host?.caption() ?? null : null);

  private ensureCompositor(): ClipCompositor | null {
    if (this.compositor) return this.compositor;
    const host = this.host;
    const source = host?.mapCanvas();
    if (!host || !source || !this.mime) return null;
    const out = outputSize(this.aspect, host.shortSide);
    host.setCapture({ aspect: this.aspect, outW: out.w });
    this.compositor = new ClipCompositor({ source, aspect: this.aspect, width: out.w, height: out.h, caption: this.captionNow });
    return this.compositor;
  }

  private releaseCompositorIfIdle() {
    if (this.filming || !this.compositor) return;
    this.compositor.dispose();
    this.compositor = null;
    this.host?.setCapture(null);
  }

  start(): boolean {
    if (this.recording || !this.mime) return false;
    const c = this.ensureCompositor();
    if (!c) return false;
    this.recording = new StreamRecording(c.captureStream(), this.mime, performance.now());
    this.limitTimer = setTimeout(() => { void this.stop(); }, this.seconds * 1000);
    this.changed();
    return true;
  }

  async stop(): Promise<void> {
    const r = this.recording;
    if (!r) return;
    this.recording = null;
    if (this.limitTimer) clearTimeout(this.limitTimer);
    this.limitTimer = null;
    this.releaseCompositorIfIdle();
    this.changed();
    this.keep(await r.stop(), r.mimeType);
  }

  setBuffering(on: boolean) {
    if (on === (this.buffer !== null) || !this.mime) return;
    if (on) {
      const c = this.ensureCompositor();
      if (!c) return;
      this.buffer = new ClipBuffer(c.captureStream(), this.mime, () => performance.now());
    } else {
      this.buffer?.dispose();
      this.buffer = null;
      this.releaseCompositorIfIdle();
    }
    this.changed();
  }

  /** Keep what the buffer holds as the finished clip. */
  async clipBuffer(): Promise<boolean> {
    if (!this.buffer || !this.mime) return false;
    const blob = await this.buffer.clip();
    if (!blob) return false;
    this.keep(blob, this.mime);
    return true;
  }

  private keep(blob: Blob, mime: string) {
    this.discard();
    this.clip = { blob, url: URL.createObjectURL(blob), name: clipFileName(new Date(), extensionFor(mime)) };
    this.changed();
  }

  discard() {
    if (!this.clip) return;
    URL.revokeObjectURL(this.clip.url);
    this.clip = null;
    this.changed();
  }

  dispose() {
    this.recording?.discard();
    this.recording = null;
    this.buffer?.dispose();
    this.buffer = null;
    if (this.limitTimer) clearTimeout(this.limitTimer);
    this.compositor?.dispose();
    this.compositor = null;
    this.host?.setCapture(null);
    this.discard();
  }
}
