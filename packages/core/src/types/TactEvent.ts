import type { Answer } from "src/types/Answer";

/**
 * What happened, for your analytics. `by` says whether Tact chose the moment,
 * or somebody pressed a button.
 *
 * @example
 * ```ts
 * const onEvent = (event: TactEvent) => trace.track(`ask_${event.type}`, event);
 * ```
 */
export type TactEvent<Name extends string = string> =
  | { type: "shown"; ask: Name; by: "tact" | "person" }
  | { type: "answered"; ask: Name; answer: Answer };
