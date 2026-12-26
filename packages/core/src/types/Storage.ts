type Maybe<Value> = Value | Promise<Value>;

/**
 * Where Tact remembers. `localStorage` and `AsyncStorage` fit as they are.
 *
 * @example
 * ```ts
 * const storage: Storage = {
 *   getItem: (key) => mmkv.getString(key),
 *   setItem: (key, value) => mmkv.set(key, value),
 *   removeItem: (key) => mmkv.remove(key),
 * };
 * ```
 */
export type Storage = {
  getItem: (key: string) => Maybe<string | null | undefined>;
  setItem: (key: string, value: string) => unknown;
  removeItem: (key: string) => unknown;
};
