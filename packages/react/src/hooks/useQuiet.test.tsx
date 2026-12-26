// @vitest-environment jsdom
import { act, render, renderHook } from "@testing-library/react";
import { createShop } from "src/hooks/hooks.fixture";
import { useAsk } from "src/hooks/useAsk";
import { useQuiet } from "src/hooks/useQuiet";
import { expect, test } from "vitest";

test("quiet while there is a reason", async () => {
  const { tact, save, errors, wrapper } = createShop();

  const { rerender } = renderHook<void, { why: string | null }>(
    ({ why }) => {
      useQuiet(why);
      useAsk();
    },
    { wrapper, initialProps: { why: "call" } },
  );

  await tact.start();
  await act(save);
  expect(tact.now()).toBeNull();
  expect((await tact.explain()).survey).toMatchObject({ rule: "quiet" });

  // It does not come by itself when the call is over. The next good moment brings it.
  rerender({ why: null });
  expect(tact.now()).toBeNull();
  await act(save);
  expect(tact.now()).toMatchObject({ name: "survey" });
  expect(errors).toEqual([]);
});

test("two reasons at once: the end of one is not the end of both", async () => {
  const { tact, wrapper: Wrapper } = createShop();

  const Call = () => {
    useQuiet("call");

    return null;
  };

  const Dialog = () => {
    useQuiet("dialog");

    return null;
  };

  const { rerender, unmount } = render(
    <Wrapper>
      <Call />
      <Dialog />
    </Wrapper>,
  );

  const explainSurvey = async () => {
    const { survey } = await tact.explain();

    return survey;
  };

  await tact.start();
  tact.moment("saved");
  rerender(
    <Wrapper>
      <Call />
    </Wrapper>,
  );
  expect(await explainSurvey()).toMatchObject({
    why: "quiet: call",
  });

  unmount();
  // Now it only waits for somebody who draws.
  expect(await explainSurvey()).toMatchObject({ rule: "subscribe" });
});
