import type { Answer } from "src/types/Answer";
import type { Kept } from "src/types/internal/Kept";
import type { Shown } from "src/types/internal/Shown";

/** Something that happened and has to be remembered. */
export type Fact =
  | { type: "came" }
  | { type: "moment"; moment: string }
  | Shown
  /** It was written down and then nobody saw it. `before` and `last` are how things stood until then. */
  | {
      type: "unseen";
      ask: string;
      about: string;
      before: Kept | null;
      last: number | null;
    }
  | { type: "answered"; ask: string; about: string; answer: Answer }
  | { type: "hushed"; why: string; span: number };
