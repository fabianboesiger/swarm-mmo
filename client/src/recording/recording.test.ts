import { describe, expect, it } from "vitest";
import {
  aspectRatio, captureDpr, centredCrop, clipFileName, extensionFor, outputSize, pickBufferedRecorder, pickMimeType,
} from "./clipFormat";
import { shareMethod } from "./shareClip";

describe("clipFormat", () => {
  it("crops the largest centred rectangle of the aspect", () => {
    expect(centredCrop(1920, 1080, aspectRatio("portrait"))).toEqual({ x: (1920 - 607.5) / 2, y: 0, w: 607.5, h: 1080 });
    expect(centredCrop(390, 844, aspectRatio("portrait"))).toEqual({ x: 0, y: (844 - 390 * 16 / 9) / 2, w: 390, h: 390 * 16 / 9 });
    expect(centredCrop(800, 600, 1)).toEqual({ x: 100, y: 0, w: 600, h: 600 });
  });

  it("sizes the output by its short side", () => {
    expect(outputSize("portrait", 1080)).toEqual({ w: 1080, h: 1920 });
    expect(outputSize("landscape", 720)).toEqual({ w: 1280, h: 720 });
    expect(outputSize("square", 1080)).toEqual({ w: 1080, h: 1080 });
  });

  it("raises the map's pixel ratio enough for the output, within bounds", () => {
    expect(captureDpr(540, 1080, 1, 3)).toBe(2);
    expect(captureDpr(200, 1080, 1, 3)).toBe(3);
    expect(captureDpr(2000, 1080, 2, 3)).toBe(2);
  });

  it("prefers MP4, falls back to WebM, and reports when neither records", () => {
    expect(pickMimeType((t) => t.startsWith("video/webm"))).toBe("video/webm;codecs=vp9");
    expect(pickMimeType(() => true)).toBe("video/mp4;codecs=avc1.42E01E");
    expect(pickMimeType(() => false)).toBeNull();
    expect(extensionFor("video/mp4;codecs=avc1")).toBe("mp4");
    expect(extensionFor("video/webm")).toBe("webm");
  });

  it("names a clip by local date and time", () => {
    expect(clipFileName(new Date(2026, 11, 20, 9, 5), "mp4")).toBe("swarm-2026-12-20-0905.mp4");
  });

  it("keeps the buffered recording that holds the most footage within the window", () => {
    expect(pickBufferedRecorder([0, 30_000], 50_000, 60_000)).toBe(0);
    expect(pickBufferedRecorder([0, 30_000], 70_000, 60_000)).toBe(1);
    expect(pickBufferedRecorder([], 10, 60_000)).toBe(-1);
  });
});

describe("shareMethod", () => {
  const file = { name: "a.mp4" } as File;
  it("shares where the browser can share files", () => {
    expect(shareMethod({ share: () => {}, canShare: () => true }, file)).toBe("share");
  });
  it("downloads otherwise", () => {
    expect(shareMethod({}, file)).toBe("download");
    expect(shareMethod({ share: () => {}, canShare: () => false }, file)).toBe("download");
    expect(shareMethod({ share: () => {}, canShare: () => { throw new Error("x"); } }, file)).toBe("download");
  });
});
