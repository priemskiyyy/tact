// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { useEffect } from "react";
import { DialogsProvider, useDialogs } from "src/hooks/dialogs.fixture";
import { createShop } from "src/hooks/hooks.fixture";
import { useAsk } from "src/hooks/useAsk";
import { afterEach, expect, test } from "vitest";

afterEach(cleanup);

/** As in docs/react.md: an effect opens what Tact chose, and closes it when it is over. */
const Asks = () => {
  const ask = useAsk();
  const { open, close } = useDialogs();

  useEffect(() => {
    if (ask === null) {
      return;
    }

    open(<button onClick={() => ask.answer("later")}>{ask.name}</button>);

    return close;
  }, [ask, open, close]);

  return null;
};

const createScreen = async () => {
  const shop = createShop();

  await shop.tact.start();

  const { rerender } = render(<Asks />, {
    wrapper: ({ children }) => (
      <shop.wrapper>
        <DialogsProvider>{children}</DialogsProvider>
      </shop.wrapper>
    ),
  });

  await act(shop.save);

  expect(screen.queryByText("animation is over")).toBeNull();

  return {
    ...shop,
    leave: () => {
      rerender(<></>);
    },
    press: (name: string) => fireEvent.click(screen.getByText(name)),
  };
};

test("it is drawn once, stays while its animation runs, and nothing comes meanwhile", async () => {
  const { tact, latest, save, press, events, errors } = await createScreen();

  press("survey");
  expect(tact.now()).toBeNull();
  expect(screen.queryByText("survey")).not.toBeNull();

  latest.version = "2.5";
  await act(save);
  expect(screen.queryByText("update")).toBeNull();

  press("animation is over");
  expect(screen.queryByText("survey")).toBeNull();

  await act(save);
  expect(screen.queryByText("update")).not.toBeNull();
  expect(events).toEqual([
    { type: "shown", ask: "survey", by: "tact" },
    { type: "answered", ask: "survey", answer: "later" },
    { type: "shown", ask: "update", by: "tact" },
  ]);
  expect(errors).toEqual([]);
});

test("it closes when the screen that draws is gone", async () => {
  const { tact, leave, pass } = await createScreen();

  leave();
  await act(() => pass(0));
  expect(tact.now()).toBeNull();
  expect(screen.queryByText("animation is over")).not.toBeNull();
});

test("it closes when somebody else signs in", async () => {
  const { tact } = await createScreen();

  await act(() => tact.start("bob"));
  expect(tact.now()).toBeNull();
  expect(screen.queryByText("animation is over")).not.toBeNull();
});
