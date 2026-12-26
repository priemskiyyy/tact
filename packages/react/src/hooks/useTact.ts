import { use } from "react";
import { TactContext } from "src/context/TactContext";
import type { RegisteredTact } from "src/types/RegisteredTact";

/**
 * The Tact of this tree, for a good moment or a button.
 *
 * @example
 * ```tsx
 * const { moment, show } = useTact();
 *
 * return <Button onPress={() => show("premium")}>Go premium</Button>;
 * ```
 */
export const useTact = (): RegisteredTact => {
  const tact = use(TactContext);

  if (tact === undefined) {
    throw new Error(
      "useTact was called outside the TactProvider. Put the provider around your app.",
    );
  }

  return tact;
};
