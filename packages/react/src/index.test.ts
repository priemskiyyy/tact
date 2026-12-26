import * as react from "src/index";
import { expect, test } from "vitest";

test("what the package exports", () => {
  expect(Object.keys(react).sort()).toEqual([
    "TactProvider",
    "useAsk",
    "useQuiet",
    "useTact",
  ]);
});
