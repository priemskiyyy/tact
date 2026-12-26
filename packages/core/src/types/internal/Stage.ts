import type { Open } from "src/types/internal/Open";

/** There is room for one. */
export type Stage =
  | { status: "free" }
  /** Chosen, and being written down. Nobody sees it yet. */
  | { status: "coming" }
  | { status: "open"; open: Open }
  /** The system shows it since then, and nobody says when it is gone. */
  | { status: "running"; since: number };
