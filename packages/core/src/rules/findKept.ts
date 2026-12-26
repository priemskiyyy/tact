import { findOwn } from "src/rules/findOwn";
import type { Kept } from "src/types/internal/Kept";
import type { Saved } from "src/types/internal/Saved";

/** What is kept of an ask. Something new begins at zero, but it still waits for the last time something else was asked here. */
export const findKept = (saved: Saved, ask: string, about: string): Kept => {
  const kept = findOwn(saved.asks, ask);

  if (kept?.about === about) {
    return kept;
  }

  return { about, times: 0, end: null, last: kept?.last ?? null };
};
