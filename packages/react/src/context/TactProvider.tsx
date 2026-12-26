import { TactContext } from "src/context/TactContext";
import type { TactProviderProps } from "src/types/TactProviderProps";

/**
 * Hands one Tact to the tree below, and does nothing else. Start it where your
 * app starts.
 *
 * @example
 * ```tsx
 * <TactProvider tact={tact}>
 *   <App />
 * </TactProvider>
 * ```
 */
export const TactProvider = ({ tact, children }: TactProviderProps) => (
  <TactContext value={tact}>{children}</TactContext>
);
