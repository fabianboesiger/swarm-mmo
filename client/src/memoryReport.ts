/**
 * Formats one line of process memory and cache-size figures for the periodic log.
 *
 * Its own module, and pure, for the same reason `egressBudget.ts` and `socketIdentity.ts`
 * are: `server.ts` starts a listener at import time and cannot be unit-tested, so the actual
 * arithmetic — telling heap growth apart from native (allocator/fragmentation) growth — lives
 * here where it can be.
 *
 * Why this exists at all: Railway reports one number, the container's cgroup RSS, and gives
 * no way to tell a V8 heap that has grown its old-space limit apart from glibc arenas holding
 * onto freed socket buffers. `nativeEstimate` is the split: RSS minus what V8 itself accounts
 * for (`heapTotal`, its own reserved heap, and `external`, the C++-side memory V8 already
 * tracks for things like Buffers) is everything else with a foothold in the process —
 * malloc's arenas, its own bookkeeping, and any native module. A rising `heapUsed` points at
 * the application; a rising `native` with a flat heap points at the allocator.
 */

/** The subset of `process.memoryUsage()` this report reads. Typed narrowly so a test can
 *  construct one without importing `process`. */
export interface MemoryUsageSample {
  rss: number;
  heapTotal: number;
  heapUsed: number;
  external: number;
  arrayBuffers: number;
}

/** In-process cache sizes worth watching alongside memory, so a log line answers "is this
 *  growth application state or something else" without a second lookup. */
export interface CacheSizes {
  pushSubPlayers: number;
  pushSubDevices: number;
  attestation: { attested: number; marked: number; links: number };
  liveSockets: number;
  /** Open connections to SpacetimeDB. Should match `liveSockets`. */
  upstreamSockets: number;
  /** Web pushes in flight, dropped over the in-flight cap since boot, and log rows whose
   *  updates are currently being coalesced. */
  push: { inFlight: number; dropped: number; coalescing: number };
  sqlActive: number;
  sqlQueued: number;
  gameLogRows: number | null;
  galaxyRows: number | null;
  rollingByteKeys: { socket: number; subnet: number; global: number };
  cooldowns: number;
}

/** Bytes not accounted for by V8's own bookkeeping: everything else with a foothold in the
 *  process, chiefly the native allocator's arenas. See the module doc for why this is the
 *  figure that tells fragmentation apart from a growing heap. Floored at 0 — `heapTotal` and
 *  `external` are both already included in `rss`, but a reading taken between two GC phases
 *  can occasionally put their sum fractionally above it. */
export function nativeEstimate(sample: MemoryUsageSample): number {
  return Math.max(0, sample.rss - sample.heapTotal - sample.external);
}

function mib(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

/** One log line summarising `sample` and `caches`. */
export function formatMemoryLine(sample: MemoryUsageSample, caches: CacheSizes): string {
  const rows = (n: number | null) => (n === null ? "?" : String(n));
  return (
    `Memory: rss ${mib(sample.rss)}, heap ${mib(sample.heapUsed)}/${mib(sample.heapTotal)}, `
    + `external ${mib(sample.external)}, arrayBuffers ${mib(sample.arrayBuffers)}, `
    + `native ${mib(nativeEstimate(sample))}; `
    + `caches: push ${caches.pushSubPlayers}p/${caches.pushSubDevices}d `
    + `(${caches.push.inFlight} sending, ${caches.push.dropped} dropped, ${caches.push.coalescing} coalescing), `
    + `attest ${caches.attestation.attested}/${caches.attestation.marked}m/${caches.attestation.links}L, `
    + `sockets ${caches.liveSockets}, upstream ${caches.upstreamSockets}, `
    + `sql ${caches.sqlActive}+${caches.sqlQueued}q, `
    + `game_log2 ${rows(caches.gameLogRows)}, galaxy ${rows(caches.galaxyRows)}, `
    + `rolling ${caches.rollingByteKeys.socket}/${caches.rollingByteKeys.subnet}/${caches.rollingByteKeys.global}, `
    + `cooldowns ${caches.cooldowns}`
  );
}

/** One log line for the heap ceiling, read once at boot so a deployed `--max-old-space-size`
 *  is verifiable from the logs rather than assumed from the start command. */
export function formatHeapLimitLine(heapSizeLimitBytes: number): string {
  return `Memory: V8 heap_size_limit ${mib(heapSizeLimitBytes)}`;
}
