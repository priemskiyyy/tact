/**
 * How often something has to happen. `5` is five times, and `"3 days"` is on
 * three different days.
 *
 * @example
 * ```ts
 * const often: Often = "3 days";
 * ```
 */
export type Often = number | `${number} days`;
