import type { Storage } from "@priemskiyyy/tact";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createMMKV } from "react-native-mmkv";
import { createRecord } from "src/createRecord";
import { createTact } from "src/createTact";

const createSetup = (name: string, storage: Storage) => {
  const record = createRecord();

  return { name, record, tact: createTact({ storage, write: record.write }) };
};

type Setup = ReturnType<typeof createSetup>;

const mmkv = createMMKV();

/** The same rules over both storages. One of them answers at once, and the other one later. */
export const setups = [
  createSetup("AsyncStorage", AsyncStorage),
  createSetup("MMKV", {
    getItem: (key) => mmkv.getString(key),
    setItem: (key, value) => {
      mmkv.set(key, value);
    },
    removeItem: (key) => mmkv.remove(key),
  }),
] satisfies [Setup, ...Setup[]];
