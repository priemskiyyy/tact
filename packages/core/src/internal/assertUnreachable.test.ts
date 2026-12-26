import { assertUnreachable } from "src/internal/assertUnreachable";
import { expect, test } from "vitest";

test("says what nobody expected", () => {
  // A case that somebody forgot does not compile, so only JavaScript gets here.
  expect(() => {
    Reflect.apply(assertUnreachable, undefined, [{ type: "new" }]);
  }).toThrow('Tact: nobody expected {"type":"new"}.');
});
