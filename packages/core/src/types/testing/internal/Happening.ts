import type { Answer } from "src/types/Answer";

/** What a diary has pages for. */
export type Happening =
  | { what: "came" }
  | { what: "moment"; name: string }
  | { what: "shown"; name: string; about: string }
  | { what: "said"; name: string; about: string; answer: Answer }
  | { what: "hushed"; span: number };
