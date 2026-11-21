import { describe, it, expect } from "vitest";
import { nativeEstimate, formatMemoryLine, formatHeapLimitLine, type CacheSizes } from "./memoryReport";

const emptyCaches: CacheSizes = {
  pushSubPlayers: 0,
  pushSubDevices: 0,
  attestation: { attested: 0, marked: 0, links: 0 },
  liveSockets: 0,
  upstreamSockets: 0,
  push: { inFlight: 0, dropped: 0, coalescing: 0 },
  sqlActive: 0,
  sqlQueued: 0,
  gameLogRows: null,
  galaxyRows: null,
  rollingByteKeys: { socket: 0, subnet: 0, global: 0 },
  cooldowns: 0,
};

describe("nativeEstimate", () => {
  it("is rss minus what V8 already accounts for", () => {
    const rss = 300 * 1024 * 1024;
    const heapTotal = 80 * 1024 * 1024;
    const external = 20 * 1024 * 1024;
    expect(nativeEstimate({ rss, heapTotal, heapUsed: 40 * 1024 * 1024, external, arrayBuffers: 0 }))
      .toBe(rss - heapTotal - external);
  });

  it("floors at zero rather than going negative", () => {
    // A reading taken between GC phases can put heapTotal + external fractionally above rss.
    const rss = 100;
    expect(nativeEstimate({ rss, heapTotal: 80, heapUsed: 40, external: 30, arrayBuffers: 0 })).toBe(0);
  });
});

describe("formatMemoryLine", () => {
  it("includes rss, heap, native and every cache count", () => {
    const line = formatMemoryLine(
      {
        rss: 300 * 1024 * 1024,
        heapTotal: 80 * 1024 * 1024,
        heapUsed: 40 * 1024 * 1024,
        external: 5 * 1024 * 1024,
        arrayBuffers: 2 * 1024 * 1024,
      },
      { ...emptyCaches, pushSubPlayers: 3, pushSubDevices: 4, liveSockets: 7, upstreamSockets: 9, gameLogRows: 120, galaxyRows: 6 },
    );
    expect(line).toContain("rss 300.0 MiB");
    expect(line).toContain("heap 40.0 MiB/80.0 MiB");
    expect(line).toContain("native 215.0 MiB");
    expect(line).toContain("push 3p/4d");
    expect(line).toContain("sockets 7, upstream 9");
    expect(line).toContain("game_log2 120");
    expect(line).toContain("galaxy 6");
  });

  it("renders an unavailable row count as a question mark rather than a number", () => {
    const line = formatMemoryLine(
      { rss: 0, heapTotal: 0, heapUsed: 0, external: 0, arrayBuffers: 0 },
      emptyCaches,
    );
    expect(line).toContain("game_log2 ?");
    expect(line).toContain("galaxy ?");
  });
});

describe("formatHeapLimitLine", () => {
  it("reports the limit in MiB", () => {
    expect(formatHeapLimitLine(512 * 1024 * 1024)).toBe("Memory: V8 heap_size_limit 512.0 MiB");
  });
});
