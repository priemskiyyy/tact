import { createTestStorage } from "src/testing/createTestStorage";
import type { Storage } from "src/types/Storage";

/** A storage that does nothing before it is told to. So something can happen between any two of its steps. */
export const createStepStorage = () => {
  const memory = createTestStorage();
  const waiting: (() => void)[] = [];

  const wait = () =>
    new Promise<void>((resolve) => {
      waiting.push(resolve);
    });

  const storage: Storage = {
    getItem: async (key) => {
      await wait();

      return memory.getItem(key);
    },
    setItem: async (key, value) => {
      await wait();
      memory.setItem(key, value);
    },
    removeItem: async (key) => {
      await wait();
      memory.removeItem(key);
    },
  };

  const rest = async () => {
    for (let time = 0; time < 40; time += 1) {
      await Promise.resolve();
    }
  };

  /** Lets it do one thing. */
  const step = async () => {
    const [next] = waiting.splice(0, 1);

    next?.();
    await rest();
  };

  const settle = async () => {
    await rest();

    while (waiting.length > 0) {
      await step();
    }
  };

  return { all: memory.all, storage, rest, step, settle };
};
