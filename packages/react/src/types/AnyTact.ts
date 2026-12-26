import type { Tact } from "@priemskiyyy/tact";

/** What the hooks need of a Tact, whatever its moments and asks are. */
export type AnyTact = Omit<Tact, "options">;
