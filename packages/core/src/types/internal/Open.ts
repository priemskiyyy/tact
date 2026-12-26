import type { About } from "src/types/About";
import type { Answer } from "src/types/Answer";

/** What is open, before the types know which one it is. */
export type Open = {
  name: string;
  about?: About;
  answer: (said: Answer) => void;
};
