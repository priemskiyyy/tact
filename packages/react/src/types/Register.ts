/**
 * Tells the hooks which Tact the app has. Extend it once, next to the Tact.
 *
 * @example
 * ```ts
 * declare module "@priemskiyyy/tact-react" {
 *   interface Register {
 *     tact: typeof tact;
 *   }
 * }
 * ```
 */
export interface Register {}
