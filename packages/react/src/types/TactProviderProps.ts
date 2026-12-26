import type { PropsWithChildren } from "react";
import type { RegisteredTact } from "src/types/RegisteredTact";

/**
 * The Tact of the tree: the one of the app, or one of `createTestTact`.
 *
 * @example
 * ```tsx
 * const props: TactProviderProps = { tact };
 * ```
 */
export type TactProviderProps = PropsWithChildren<{ tact: RegisteredTact }>;
