import type { Happening } from "src/types/testing/internal/Happening";

/** One thing in a diary, and when it was. */
export type Page = Happening & { now: number };
