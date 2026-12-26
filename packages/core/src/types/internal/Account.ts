import type { Fact } from "src/types/internal/Fact";
import type { Saved } from "src/types/internal/Saved";

/** One account on this phone, and what is known of it. */
export type Account = {
  key: string;
  /** A guest who came after somebody had signed in. They have nothing to do with the one before. */
  isLater: boolean;
  /** What the storage said last. `undefined`: it was never read. */
  text: string | null | undefined;
  /** What that means. */
  read: Saved;
  /** What happened since then, and is not written down yet. */
  unsaved: { fact: Fact; now: number }[];
  /** Whoever has all of it now. Only a guest has one. */
  heir: Account | null;
  isForgotten: boolean;
};
