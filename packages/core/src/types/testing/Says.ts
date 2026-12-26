import type { Answer } from "src/types/Answer";

/** What somebody does with a popup. `leaves` closes the app instead of answering. */
export type Says = Answer | "leaves";
