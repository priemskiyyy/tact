import type { About } from "src/types/About";
import type { Need } from "src/types/internal/Need";
import type { Span } from "src/types/internal/Span";

/** An ask that was checked, with every word in it. */
export type Rule = {
  name: string;
  after: Need[];
  every: Span | null;
  times: number | null;
  when: (() => boolean | Promise<boolean>) | null;
  about: (() => About | null) | null;
  isUrgent: boolean;
  run: (() => unknown) | null;
};
