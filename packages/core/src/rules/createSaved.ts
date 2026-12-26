import type { Saved } from "src/types/internal/Saved";

/** Somebody new. */
export const createSaved = (now: number): Saved => ({
  version: 1,
  since: now,
  last: null,
  moments: {},
  asks: {},
  quiet: {},
});
