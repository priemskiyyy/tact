import { afterEach, beforeEach, expect, jest, test } from "@jest/globals";
import { attackStorage } from "@priemskiyyy/tact/testing";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as StoreReview from "expo-store-review";
import { AppState, Modal } from "react-native";
import type { AppStateStatus } from "react-native";
import { App } from "src/App";
import { setups } from "src/setups";

jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest"),
);
// MMKV keeps everything in memory in a test. Only what loads the native part has to go.
jest.mock("react-native-nitro-modules", () => ({ NitroModules: {} }));
jest.mock("expo-store-review", () => ({
  isAvailableAsync: jest.fn(async () => true),
  requestReview: jest.fn(async () => undefined),
}));

const NOTIFICATIONS = "A quote each morning?";
const PREMIUM = "All quotes";

const press = (name: string) =>
  act(async () => {
    fireEvent.press(screen.getByRole("button", { name }));
  });

const wait = (seconds: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(seconds * 1_000);
  });

/** Where the app is now, as the phone says it. */
const move = (state: AppStateStatus) => {
  AppState.currentState = state;
};

/** A good moment, and the calm after it. */
const save = async () => {
  await press("Save a quote");
  await wait(1);
};

beforeEach(async () => {
  jest.useFakeTimers();

  for (const { tact } of setups) {
    await tact.start();
    tact.moment("opened");
  }

  render(<App />);
});

afterEach(async () => {
  move("active");

  for (const { tact } of setups) {
    await tact.forget();
    await tact.dispose();
  }

  jest.useRealTimers();
});

test.each(["AsyncStorage", "MMKV"])(
  "%s: a good moment after the first seconds, and later is no answer for ever",
  async (name) => {
    await press(name);
    await save();
    expect(screen.queryByLabelText(NOTIFICATIONS)).toBeNull();

    await wait(10);
    await save();
    expect(screen.getByLabelText(NOTIFICATIONS)).toBeOnTheScreen();

    await press("Later");
    expect(screen.queryByLabelText(NOTIFICATIONS)).toBeNull();

    // Longer than the gap, and it needs three.
    await wait(20);
    await save();
    expect(screen.getByLabelText(PREMIUM)).toBeOnTheScreen();
  },
);

test("the back button of Android is no answer, and a button always opens", async () => {
  await press("Go premium");
  expect(screen.getByLabelText(PREMIUM)).toBeOnTheScreen();

  await act(async () => {
    fireEvent(screen.UNSAFE_getByType(Modal), "requestClose");
  });
  expect(screen.queryByLabelText(PREMIUM)).toBeNull();
  // By its text, as a screen reader finds it.
  expect(
    screen.getByText(
      /"ask":"premium","by":"person".*"ask":"premium","answer":"later"/s,
    ),
  ).toBeOnTheScreen();

  await press("Go premium");
  await press("Never");
  await press("Go premium");
  expect(screen.getByLabelText(PREMIUM)).toBeOnTheScreen();
});

test.each<AppStateStatus>(["background", "inactive"])(
  "nothing opens while the app is %s, and it comes when somebody is back soon",
  async (state) => {
    await wait(10);
    move(state);
    await save();
    await wait(3);
    expect(screen.queryByLabelText(NOTIFICATIONS)).toBeNull();

    move("active");
    await wait(3);
    expect(screen.getByLabelText(NOTIFICATIONS)).toBeOnTheScreen();
  },
);

test("whoever locks the phone and comes back late has lost nothing", async () => {
  await wait(10);
  move("background");
  await save();
  await wait(60);
  move("active");
  await wait(5);
  expect(screen.queryByLabelText(NOTIFICATIONS)).toBeNull();

  await save();
  expect(screen.getByLabelText(NOTIFICATIONS)).toBeOnTheScreen();
});

test("nothing comes in a call, and `explain` says why", async () => {
  await wait(10);
  await press("Call");
  await save();
  await press("Why?");
  expect(screen.queryByLabelText(NOTIFICATIONS)).toBeNull();
  expect(screen.getByText("notifications: quiet: call")).toBeOnTheScreen();
  expect(screen.getByText("premium: saved: 1 of 3")).toBeOnTheScreen();
});

test("the phone draws the rating, and only if it can", async () => {
  await wait(10);

  for (const answer of ["Never", "Never"]) {
    await save();
    await save();
    await save();
    await press(answer);
    await wait(20);
  }

  expect(StoreReview.requestReview).toHaveBeenCalledTimes(0);
  await save();
  expect(StoreReview.isAvailableAsync).toHaveBeenCalled();
  expect(StoreReview.requestReview).toHaveBeenCalledTimes(1);
});

test.each(setups)("$name remembers what Tact writes", async ({ tact }) => {
  expect(await attackStorage(() => tact.options.storage)).toEqual([]);
});
