// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { createShop } from "src/hooks/hooks.fixture";
import { useTact } from "src/hooks/useTact";
import { expect, test, vi } from "vitest";

test("gives the Tact of the tree", () => {
  const { tact, wrapper } = createShop();

  expect(renderHook(useTact, { wrapper }).result.current).toBe(tact);
});

test("without a provider it says so", () => {
  // React writes down what a component throws.
  vi.spyOn(console, "error").mockImplementation(() => {});

  expect(() => renderHook(useTact)).toThrow(
    "useTact was called outside the TactProvider. Put the provider around your app.",
  );
});
