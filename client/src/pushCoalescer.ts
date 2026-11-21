/**
 * Rate-limits repeated pushes for the same key (a `game_log2` row id) to one per interval,
 * always delivering the newest value.
 *
 * The module merges repeats of a log event into one row and updates it in place, so a player
 * under a stream of small attacks produces one row update per hit. Each update used to become
 * an outbound web push, so the proxy's push traffic scaled with the attacker's launch rate.
 * Here the first update for a key goes out at once, later ones within the interval collapse
 * into a single trailing send carrying the latest row.
 *
 * Every live key holds exactly one timer, and a key with nothing pending is dropped when its
 * timer fires, so the map only ever holds keys updated within the last interval.
 */
export class PushCoalescer<T> {
  private readonly entries = new Map<string, { latest: T | null; timer: ReturnType<typeof setTimeout> }>();

  private readonly intervalMs: number;
  private readonly send: (value: T) => void;

  constructor(intervalMs: number, send: (value: T) => void) {
    this.intervalMs = intervalMs;
    this.send = send;
  }

  offer(key: string, value: T): void {
    const entry = this.entries.get(key);
    if (entry) {
      entry.latest = value;
      return;
    }
    this.send(value);
    this.arm(key);
  }

  get size(): number {
    return this.entries.size;
  }

  private arm(key: string): void {
    const timer = setTimeout(() => {
      const entry = this.entries.get(key);
      this.entries.delete(key);
      if (entry?.latest != null) {
        this.send(entry.latest);
        this.arm(key);
      }
    }, this.intervalMs);
    // Never keep the process alive for a notification.
    (timer as { unref?: () => void }).unref?.();
    this.entries.set(key, { latest: null, timer });
  }
}
