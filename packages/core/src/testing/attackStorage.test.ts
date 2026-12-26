import { attackStorage } from "src/testing/attackStorage";
import { createTestStorage } from "src/testing/createTestStorage";
import { expect, test } from "vitest";

/** A phone whose disk stays the same when the app starts again. */
const createPhone = () => {
  const { getItem, setItem, removeItem } = createTestStorage();

  return { getItem, setItem, removeItem };
};

test("a storage that is fine, at once and with promises", async () => {
  const phone = createPhone();

  expect(await attackStorage(() => phone)).toEqual([]);
  expect(
    await attackStorage(() => ({
      getItem: async (key) => phone.getItem(key),
      setItem: async (key, value) => phone.setItem(key, value),
      removeItem: async (key) => phone.removeItem(key),
    })),
  ).toEqual([]);
});

test("nothing is left behind", async () => {
  const phone = createTestStorage();

  await attackStorage(() => phone);

  expect(phone.all.size).toBe(0);
});

test("a storage that forgets when the app starts again", async () => {
  expect(await attackStorage(createPhone)).toEqual([
    'getItem("tact") gives null when the app starts again, and not "tact".',
    'getItem("tact:7f3a") gives null when the app starts again, and not "tact:7f3a".',
    'getItem("tact:somebody+1@example.com") gives null when the app starts again, and not "tact:somebody+1@example.com".',
  ]);
});

test("a keychain that knows no colon", async () => {
  const phone = createPhone();

  const setItem = (key: string, value: string) => {
    if (!/^[\w.-]+$/.test(key)) {
      throw new Error("Invalid key");
    }

    phone.setItem(key, value);
  };

  const complaints = await attackStorage(() => ({ ...phone, setItem }));

  expect(complaints).toContain(
    'setItem("tact:7f3a") with "{}" throws: Error: Invalid key',
  );
  expect(complaints.join()).not.toContain('"tact")');
});

test("one key for everybody", async () => {
  const phone = createPhone();

  expect(
    await attackStorage(() => ({
      getItem: () => phone.getItem("one"),
      setItem: (_key, value) => phone.setItem("one", value),
      removeItem: () => phone.removeItem("one"),
    })),
  ).toContain(
    'getItem("tact") gives "tact:somebody+1@example.com" when the app starts again, and not "tact".',
  );
});

test("a remove that does nothing", async () => {
  const phone = createPhone();

  expect(
    await attackStorage(() => ({ ...phone, removeItem: () => {} })),
  ).toEqual([
    'getItem("tact") gives "tact" after it was removed, and not null.',
    'getItem("tact:7f3a") gives "tact:7f3a" after it was removed, and not null.',
    'getItem("tact:somebody+1@example.com") gives "tact:somebody+1@example.com" after it was removed, and not null.',
  ]);
});

test("a remove that throws, as with a method that was renamed", async () => {
  const phone = createPhone();

  const removeItem = async () => {
    throw new TypeError("mmkv.delete is not a function");
  };

  expect(await attackStorage(() => ({ ...phone, removeItem }))).toContain(
    'removeItem("tact") of what is not there throws: TypeError: mmkv.delete is not a function',
  );
});

test("a text that is cut, one that is changed, and an empty one for nothing", async () => {
  const phone = createPhone();

  const complaints = await attackStorage(() => ({
    getItem: (key) => phone.getItem(key) ?? "",
    setItem: (key, value) => {
      phone.setItem(key, value.slice(0, 2_048).replaceAll("\n", " "));
    },
    removeItem: phone.removeItem,
  }));

  expect(complaints).toContain(
    'getItem("tact") gives "" before it was written, and not null.',
  );
  expect(complaints).toContain(
    'getItem("tact") gives 2048 characters after it was written, and not 4011 characters.',
  );
  expect(
    complaints.filter((one) => one.startsWith('getItem("tact") gives "{')),
  ).toHaveLength(1);
});

test("a read that throws", async () => {
  expect(
    await attackStorage(() => ({
      ...createPhone(),
      getItem: () => {
        throw new Error("locked");
      },
    })),
  ).toContain('getItem("tact") before it was written throws: Error: locked');
});
