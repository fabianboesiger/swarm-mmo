import { useSyncExternalStore } from "react";
import type { ClipStudio } from "./clipStudio";

/** Re-render on every change to the studio. */
export function useStudio(studio: ClipStudio) {
  return useSyncExternalStore((fn) => studio.subscribe(fn), () => studio.snapshot());
}
