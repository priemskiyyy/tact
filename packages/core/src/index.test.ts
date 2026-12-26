import * as core from "src/index";
import * as testing from "src/testing";
import { expect, test } from "vitest";

test("exports nothing by accident", () => {
  expect(Object.keys(core)).toEqual(["Tact"]);
  expect(Object.keys(testing)).toEqual([
    "attack",
    "attackStorage",
    "createTestClock",
    "createTestStorage",
    "createTestTact",
    "stress",
  ]);
});
