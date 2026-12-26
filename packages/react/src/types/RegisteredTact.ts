import type { AnyTact } from "src/types/AnyTact";
import type { Register } from "src/types/Register";

/**
 * The Tact that your app registered. Without one every string is a name.
 *
 * @example
 * ```ts
 * type Ask = NonNullable<ReturnType<RegisteredTact["now"]>>["name"];
 * ```
 */
export type RegisteredTact = Register extends {
  tact: infer One extends AnyTact;
}
  ? One
  : AnyTact;
