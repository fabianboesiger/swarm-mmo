import { useEffect, useRef, useState } from "react";

interface DbTable {
  onInsert(cb: () => void): void;
  onUpdate?(cb: () => void): void;
  onDelete(cb: () => void): void;
  removeOnInsert(cb: () => void): void;
  removeOnUpdate?(cb: () => void): void;
  removeOnDelete(cb: () => void): void;
}

/** True when both lists hold the same table handles in the same order. */
export function sameTables(a: readonly unknown[], b: readonly unknown[]): boolean {
  return a.length === b.length && a.every((t, i) => t === b[i]);
}

/**
 * Re-render when any of the given DB tables change.
 * Debounces rapid changes into a single re-render (`intervalMs`, default 200ms).
 */
export function useDbChange(tables: DbTable[], intervalMs = 200): number {
  const [version, forceUpdate] = useState(0);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Callers pass a fresh array literal every render, so depending on `tables` directly
  // would tear down and re-register every listener on every render. The SDK caches one
  // handle per table per connection, though, so the handles themselves only change when
  // the game reconnects with a new `DbConnection`. Keep the bound list in state and swap
  // it only then (React's "adjust state during render" pattern); without this the
  // listeners stay on the dead connection's tables and the caller never refreshes again.
  const [bound, setBound] = useState(tables);
  if (!sameTables(bound, tables)) setBound(tables);
  // Read once at mount, not on every render, so a caller that passes a stable constant
  // never tears down its listeners.
  const intervalRef = useRef(intervalMs);
  const mountedRef = useRef(false);

  useEffect(() => {
    const onChange = () => {
      if (debounceRef.current) return;
      debounceRef.current = setTimeout(() => {
        debounceRef.current = null;
        forceUpdate((n) => n + 1);
      }, intervalRef.current);
    };

    for (const table of bound) {
      table.onInsert(onChange);
      table.onUpdate?.(onChange);
      table.onDelete(onChange);
    }
    // A rebind means a new connection whose cache already differs from what the caller
    // last read, so refresh once now instead of waiting for the next row event.
    if (mountedRef.current) forceUpdate((n) => n + 1);
    mountedRef.current = true;

    return () => {
      for (const table of bound) {
        table.removeOnInsert(onChange);
        table.removeOnUpdate?.(onChange);
        table.removeOnDelete(onChange);
      }
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
    };
  }, [bound]);

  return version;
}
