import { AppState } from "react-native";
import type { AppStateStatus } from "react-native";
import { isInBackground } from "src/utils/isInBackground.native";
import { expect, test, vi } from "vitest";

// React Native itself is written in Flow, and only its own bundler reads that. The app in `examples/expo` has the real one.
vi.mock("react-native", () => ({ AppState: { currentState: "active" } }));

test.each<[AppStateStatus | null, boolean]>([
  ["active", false],
  ["inactive", true],
  ["background", true],
  ["extension", false],
  ["unknown", false],
  [null, false],
])("an app that is %s is away: %s", (state, isAway) => {
  AppState.currentState = state;

  expect(isInBackground()).toBe(isAway);
});
