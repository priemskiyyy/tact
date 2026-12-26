import type { Storage } from "src/types/Storage";

/** What Tact writes for a guest, for an account, and for one that signed in with an address. */
const KEYS = ["tact", "tact:7f3a", "tact:somebody+1@example.com"];

/** Quotes, a line break, letters of others, and one that takes two places. */
const TEXT = '{"about":"\u00fc \u0457 \u4e2d \ud83c\udf89 \\" \n"}';

/** More than Tact writes for ten asks, and less than any storage should mind. */
const LONG = JSON.stringify({ text: "x".repeat(4_000) });

const show = (value: unknown) => {
  if (typeof value === "string" && value.length > 60) {
    return `${value.length} characters`;
  }

  return JSON.stringify(value);
};

/**
 * Treats a storage of yours as Tact will, and says what is wrong with it. An
 * empty list is good. `open` is called again for each start of the app, and has
 * to find what was written before.
 *
 * @example
 * ```ts
 * expect(await attackStorage(() => createStorage(mmkv))).toEqual([]);
 * ```
 */
export const attackStorage = async (open: () => Storage) => {
  const complaints = new Set<string>();

  /** What cannot be done is a complaint, and nothing else is tried with it. */
  const attempt = async (what: string, run: () => unknown) => {
    try {
      await run();

      return true;
    } catch (error) {
      complaints.add(`${what} throws: ${String(error)}`);

      return false;
    }
  };

  const expect = async (
    storage: Storage,
    key: string,
    { text, when }: { text: string | null; when: string },
  ) => {
    await attempt(`getItem("${key}") ${when}`, async () => {
      const got = (await storage.getItem(key)) ?? null;

      if (got !== text) {
        complaints.add(
          `getItem("${key}") gives ${show(got)} ${when}, and not ${show(text)}.`,
        );
      }
    });
  };

  const write = async (storage: Storage, key: string, text: string) => {
    const isWritten = await attempt(
      `setItem("${key}") with ${show(text)}`,
      () => storage.setItem(key, text),
    );

    if (isWritten) {
      await expect(storage, key, { text, when: "after it was written" });
    }
  };

  for (const key of KEYS) {
    const storage = open();

    await attempt(`removeItem("${key}") of what is not there`, () =>
      storage.removeItem(key),
    );
    await expect(storage, key, { text: null, when: "before it was written" });

    for (const text of ["{}", TEXT, LONG]) {
      await write(storage, key, text);
    }
  }

  // Each key has a text of its own, so that two that are the same place are found.
  for (const key of KEYS) {
    await attempt(`setItem("${key}")`, () => open().setItem(key, key));
  }

  for (const key of KEYS) {
    await expect(open(), key, {
      text: key,
      when: "when the app starts again",
    });
  }

  for (const key of KEYS) {
    const storage = open();

    await attempt(`removeItem("${key}")`, () => storage.removeItem(key));
    await expect(storage, key, { text: null, when: "after it was removed" });
  }

  return [...complaints];
};
