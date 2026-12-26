import type { Span } from "src/types/internal/Span";

/** What holds for all asks. */
export type Pace = { gap: Span; grace: Span; pause: Span };
