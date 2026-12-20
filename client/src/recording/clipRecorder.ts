// Recording the map in the browser. A compositor copies the filmed part of the map canvas
// into a canvas of the clip's size each frame and draws the site mark and the caption on
// it; MediaRecorder encodes that canvas's stream. Everything stays on the player's device:
// nothing is uploaded, so recording costs the server nothing.
//
// The arithmetic (crop, size, format, which buffered recorder to keep) is in clipFormat.ts
// and unit-tested there; this file is the thin browser layer around it, covered by the
// Playwright recording spec.
import { ACCENT, FONT_DISPLAY, MAP_BG, TEXT_STRONG, withAlpha } from "../theme";
import { CLIP_FPS, aspectRatio, centredCrop, pickBufferedRecorder, type Aspect } from "./clipFormat";

const SITE_MARK = "swarm-mmo.com";

export interface CompositorOptions {
  source: HTMLCanvasElement;
  aspect: Aspect;
  width: number;
  height: number;
  /** The caption for this frame, or null for none. Read every frame. */
  caption: () => string | null;
}

/**
 * Owns the clip-sized canvas and keeps it in step with the map. Runs its own animation
 * frame loop rather than hooking the map's: a frame callback sees the map canvas either
 * before or after the map drew, never halfway, so every copy is a whole frame.
 */
export class ClipCompositor {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private raf = 0;
  private stream: MediaStream | null = null;
  private readonly opts: CompositorOptions;

  constructor(opts: CompositorOptions) {
    this.opts = opts;
    this.canvas = document.createElement("canvas");
    this.canvas.width = opts.width;
    this.canvas.height = opts.height;
    const ctx = this.canvas.getContext("2d");
    if (!ctx) throw new Error("2d context unavailable");
    this.ctx = ctx;
    const tick = () => {
      this.draw();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  captureStream(): MediaStream {
    this.stream ??= this.canvas.captureStream(CLIP_FPS);
    return this.stream;
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    for (const t of this.stream?.getTracks() ?? []) t.stop();
    this.stream = null;
  }

  private draw() {
    const { source, aspect } = this.opts;
    const { ctx, canvas } = this;
    const W = canvas.width, H = canvas.height;
    ctx.fillStyle = MAP_BG;
    ctx.fillRect(0, 0, W, H);
    if (source.width > 0 && source.height > 0) {
      const c = centredCrop(source.width, source.height, aspectRatio(aspect));
      ctx.drawImage(source, c.x, c.y, c.w, c.h, 0, 0, W, H);
    }
    const unit = Math.min(W, H) / 1080;
    // Short-video apps lay their buttons over the bottom and the right edge of a portrait
    // clip, so the mark sits top left there and bottom left otherwise.
    const pad = Math.round(48 * unit);
    ctx.save();
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.font = `600 ${Math.round(34 * unit)}px ${FONT_DISPLAY}`;
    ctx.fillStyle = ACCENT;
    ctx.globalAlpha = 0.85;
    const markY = aspect === "portrait" ? pad + Math.round(110 * unit) : H - pad;
    ctx.fillText(SITE_MARK, pad, markY);
    const caption = this.opts.caption();
    if (caption) {
      ctx.globalAlpha = 1;
      ctx.textAlign = "center";
      ctx.font = `600 ${Math.round(48 * unit)}px ${FONT_DISPLAY}`;
      const capY = aspect === "portrait" ? Math.round(H * 0.22) : pad + Math.round(48 * unit);
      // A plain box behind the line keeps it readable over a busy map.
      const tw = ctx.measureText(caption).width;
      const bx = Math.round(20 * unit), by = Math.round(14 * unit), size = Math.round(48 * unit);
      ctx.fillStyle = withAlpha(MAP_BG, 0.72);
      ctx.fillRect(W / 2 - tw / 2 - bx, capY - size - by / 2, tw + 2 * bx, size + 2 * by);
      ctx.fillStyle = TEXT_STRONG;
      ctx.fillText(caption, W / 2, capY);
    }
    ctx.restore();
  }
}

/** One recording of a stream, from start to `stop()`. */
export class StreamRecording {
  private readonly recorder: MediaRecorder;
  private readonly chunks: Blob[] = [];
  private readonly done: Promise<Blob>;
  readonly startedAt: number;

  readonly mimeType: string;

  constructor(stream: MediaStream, mimeType: string, now: number) {
    this.startedAt = now;
    this.mimeType = mimeType;
    this.recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000 });
    this.done = new Promise<Blob>((resolve, reject) => {
      this.recorder.ondataavailable = (e) => { if (e.data.size > 0) this.chunks.push(e.data); };
      this.recorder.onstop = () => resolve(new Blob(this.chunks, { type: mimeType.split(";")[0] }));
      this.recorder.onerror = () => reject(new Error("recording failed"));
    });
    this.recorder.start(1000);
  }

  stop(): Promise<Blob> {
    if (this.recorder.state !== "inactive") this.recorder.stop();
    return this.done;
  }

  /** Stop and throw the footage away. */
  discard() {
    if (this.recorder.state !== "inactive") this.recorder.stop();
  }
}

/** Window of the rolling buffer; a clip from it holds half to all of this. */
export const BUFFER_WINDOW_MS = 60_000;

/**
 * The rolling buffer behind "clip what just happened". MediaRecorder cannot cut the front
 * off a recording, so two recordings run half a window apart, each restarting when it fills
 * the window; one of them always holds at least half a window. A clip takes that one and
 * starts a fresh recording in its place.
 */
export class ClipBuffer {
  private recordings: StreamRecording[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly stream: MediaStream;
  private readonly mimeType: string;
  private readonly clock: () => number;

  constructor(stream: MediaStream, mimeType: string, clock: () => number) {
    this.stream = stream;
    this.mimeType = mimeType;
    this.clock = clock;
    this.recordings.push(new StreamRecording(stream, mimeType, clock()));
    this.timer = setInterval(() => this.rotate(), 1000);
  }

  private rotate() {
    const now = this.clock();
    if (this.recordings.length < 2 && now - this.recordings[0].startedAt >= BUFFER_WINDOW_MS / 2) {
      this.recordings.push(new StreamRecording(this.stream, this.mimeType, now));
    }
    this.recordings = this.recordings.map((r) => {
      if (now - r.startedAt < BUFFER_WINDOW_MS) return r;
      r.discard();
      return new StreamRecording(this.stream, this.mimeType, now);
    });
  }

  /** The buffered footage, or null when nothing has been buffered yet. */
  async clip(): Promise<Blob | null> {
    const now = this.clock();
    const i = pickBufferedRecorder(this.recordings.map((r) => r.startedAt), now, BUFFER_WINDOW_MS);
    if (i < 0) return null;
    const taken = this.recordings[i];
    this.recordings[i] = new StreamRecording(this.stream, this.mimeType, now);
    return taken.stop();
  }

  dispose() {
    if (this.timer) clearInterval(this.timer);
    for (const r of this.recordings) r.discard();
    this.recordings = [];
  }
}
