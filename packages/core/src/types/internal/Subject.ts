import type { About } from "src/types/About";

/** What somebody is asked about now. */
export type Subject = {
  /** What is written down. An ask that is about nothing has an empty one. */
  id: string;
  value: About | undefined;
};
