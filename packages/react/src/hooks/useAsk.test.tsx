// @vitest-environment jsdom
import {
  act,
  cleanup,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { lazy, Suspense, use, useState } from "react";
import { TactProvider } from "src/context/TactProvider";
import { createShop } from "src/hooks/hooks.fixture";
import { useAsk } from "src/hooks/useAsk";
import { afterEach, describe, expect, test, vi } from "vitest";

afterEach(cleanup);

test("what is open, and `null` again after the answer", async () => {
  const { tact, save, events, errors, wrapper } = createShop();
  const { result } = renderHook(useAsk, { wrapper });

  await tact.start();
  await act(save);
  expect(result.current).toMatchObject({ name: "survey" });

  act(() => result.current?.answer("yes"));
  expect(result.current).toBeNull();

  // StrictMode mounts twice, and still it was shown once.
  expect(events).toEqual([
    { type: "shown", ask: "survey", by: "tact" },
    { type: "answered", ask: "survey", answer: "yes" },
  ]);
  expect(errors).toEqual([]);
});

test("what it is about", async () => {
  const { tact, latest, save, wrapper } = createShop();
  const { result } = renderHook(useAsk, { wrapper });

  latest.version = "2.5";
  await tact.start();
  await act(save);
  expect(result.current).toMatchObject({ name: "update", about: "2.5" });
});

test("whoever draws is gone, and it is closed without an answer", async () => {
  const { tact, events, pass, save, wrapper } = createShop();
  const { unmount } = renderHook(useAsk, { wrapper });

  await tact.start();
  await act(save);
  unmount();
  await pass(0);
  expect(tact.now()).toBeNull();
  expect(events.at(-1)).toEqual({
    type: "answered",
    ask: "survey",
    answer: "later",
  });
});

test("a moment that opens nothing renders nothing", async () => {
  const { tact, save, wrapper } = createShop();
  let renders = 0;

  await tact.start();
  tact.answer("survey", "no");

  renderHook(
    () => {
      renders += 1;

      return useAsk();
    },
    { wrapper },
  );

  const before = renders;

  await act(save);
  expect(renders).toBe(before);
});

describe("a screen that is hidden while it loads", () => {
  const createScreen = async () => {
    const shop = createShop();

    let finish = () => {};

    let load = () => {};

    const Page = () => {
      const [text, setText] = useState(Promise.resolve("page"));

      load = () => {
        setText(
          new Promise((resolve) => {
            finish = () => {
              resolve("next page");
            };
          }),
        );
      };

      return use(text);
    };

    const Popup = () => <output>{useAsk()?.name}</output>;

    // Without StrictMode, which runs every effect again when a screen comes back. No app of a user does.
    await act(async () =>
      render(
        <TactProvider tact={shop.tact}>
          <Suspense>
            <Page />
            <Popup />
          </Suspense>
        </TactProvider>,
      ),
    );

    await shop.tact.start();

    return {
      ...shop,
      hide: () =>
        act(async () => {
          load();
        }),
      reveal: () =>
        act(async () => {
          finish();
        }),
      read: () => screen.getByRole("status").textContent,
    };
  };

  test("uses nothing up", async () => {
    const { tact, hide, reveal, save, events, read } = await createScreen();

    await hide();
    await act(save);
    expect(events).toEqual([]);
    expect(await tact.explain()).toMatchObject({
      survey: { status: "waits", rule: "subscribe" },
    });

    await reveal();
    await act(save);
    expect(read()).toBe("survey");
  });

  test("asks after a good moment while it loaded", async () => {
    const { hide, reveal, save, pass, tact, read } = await createScreen();

    await hide();
    await act(save);
    await reveal();
    await act(() => pass(2_000));
    await act(() => tact.flush());
    expect(read()).toBe("survey");
  });

  test("keeps what was open, however long it takes", async () => {
    const { tact, hide, reveal, save, pass, read, events } =
      await createScreen();

    await act(save);
    await hide();
    await act(() => pass(60_000));
    expect(tact.now()).toMatchObject({ name: "survey" });

    await reveal();
    expect(read()).toBe("survey");
    expect(events).toHaveLength(1);
  });

  test("says later when it is gone for good", async () => {
    const { tact, hide, save, pass, events } = await createScreen();

    await act(save);
    await hide();
    cleanup();
    await act(() => pass(0));
    expect(tact.now()).toBeNull();
    expect(events.at(-1)).toMatchObject({ type: "answered", answer: "later" });
  });
});

describe("a tab in the background", () => {
  const look = (at: DocumentVisibilityState) => {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue(at);
  };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("asks nobody, and uses nothing up", async () => {
    const { tact, save, pass, events, wrapper } = createShop();
    const { result } = renderHook(useAsk, { wrapper });

    look("hidden");
    await tact.start();
    await act(save);
    await act(() => pass(60_000));
    expect(result.current).toBeNull();
    expect(events).toEqual([]);
    expect(await tact.explain()).toMatchObject({
      survey: { status: "waits", rule: "subscribe" },
    });

    look("visible");
    await act(save);
    expect(result.current).toMatchObject({ name: "survey" });
  });

  test("asks when somebody is back soon", async () => {
    const { tact, save, pass, wrapper } = createShop();
    const { result } = renderHook(useAsk, { wrapper });

    await tact.start();
    look("hidden");
    await act(save);
    look("visible");
    await act(() => pass(2_000));
    await act(() => tact.flush());
    expect(result.current).toMatchObject({ name: "survey" });
  });

  test("keeps what is open", async () => {
    const { tact, save, pass, wrapper } = createShop();
    const { result } = renderHook(useAsk, { wrapper });

    await tact.start();
    await act(save);
    look("hidden");
    await act(() => pass(60_000));
    expect(result.current).toMatchObject({ name: "survey" });
  });
});

test("a popup whose own code is loaded only then is seen, however long that takes", async () => {
  const { tact, save, pass, events } = createShop();

  let finish = () => {};

  const Survey = lazy(
    () =>
      new Promise<{ default: () => string }>((resolve) => {
        finish = () => {
          resolve({ default: () => "a survey" });
        };
      }),
  );

  const Popup = () => {
    const ask = useAsk();

    if (ask === null) {
      return undefined;
    }

    return <Survey />;
  };

  await act(async () =>
    render(
      <TactProvider tact={tact}>
        <Suspense fallback="loading">
          <Popup />
        </Suspense>
      </TactProvider>,
    ),
  );
  await tact.start();
  await act(save);
  expect(screen.getByText("loading")).toBeTruthy();

  await act(() => pass(5_000));
  await act(async () => {
    finish();
  });
  expect(screen.getByText("a survey")).toBeTruthy();
  expect(events).toEqual([{ type: "shown", ask: "survey", by: "tact" }]);
});
