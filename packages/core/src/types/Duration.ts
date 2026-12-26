/**
 * How long something takes, as in Relay, Dial and Purse.
 *
 * @example
 * ```ts
 * const gap: Duration = "3d";
 * ```
 */
export type Duration = `${number}${"ms" | "s" | "m" | "h" | "d"}`;
