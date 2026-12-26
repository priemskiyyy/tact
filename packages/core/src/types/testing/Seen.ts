/** One popup that somebody saw, and on which day. The first day is 1. */
export type Seen<Name extends string = string> = { day: number; ask: Name };
