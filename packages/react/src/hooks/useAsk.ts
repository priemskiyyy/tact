import {
  useCallback,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { useTact } from "src/hooks/useTact";
import type { RegisteredTact } from "src/types/RegisteredTact";
import { isInBackground } from "src/utils/isInBackground";

// A server has no popups, and neither has the first render of its page.
const getServerAsk = () => null;

/**
 * What to draw now, or `null`. Whoever calls it draws, so call it in one
 * component, and mount that where a popup may appear.
 *
 * @example
 * ```tsx
 * const Asks = () =>
 *   match(useAsk())
 *     .with(null, () => undefined)
 *     .with({ name: "premium" }, ({ answer }) => <Paywall onClose={() => answer("later")} />)
 *     .exhaustive();
 * ```
 */
export const useAsk = (): ReturnType<RegisteredTact["now"]> => {
  const { subscribe, now } = useTact();
  const isHidden = useRef(false);

  // While a Suspense hides this component nobody sees what it draws. React takes its layout effects away then, and no others.
  useLayoutEffect(() => {
    isHidden.current = false;

    return () => {
      isHidden.current = true;
    };
  }, []);

  const listen = useCallback(
    (onChange: () => void) =>
      subscribe(onChange, {
        isHidden: () => isHidden.current || isInBackground(),
      }),
    [subscribe],
  );

  return useSyncExternalStore(listen, now, getServerAsk);
};
