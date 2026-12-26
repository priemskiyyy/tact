import type { Storage } from "src/types/Storage";

/**
 * A storage that forgets everything when the test is over. `all` is what is in
 * it.
 *
 * @example
 * ```ts
 * const storage = createTestStorage();
 * ```
 */
export const createTestStorage = (): Storage & { all: Map<string, string> } => {
  const all = new Map<string, string>();

  return {
    all,
    getItem: (key) => all.get(key) ?? null,
    setItem: (key, value) => {
      all.set(key, value);
    },
    removeItem: (key) => {
      all.delete(key);
    },
  };
};
