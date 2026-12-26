// @vitest-environment jsdom
import { act } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { createShop } from "src/hooks/hooks.fixture";
import { useAsk } from "src/hooks/useAsk";
import { expect, test, vi } from "vitest";

const Page = () => <p>{useAsk()?.name ?? "nothing"}</p>;

test("a page from a server has no popup, and wakes up without a mismatch", async () => {
  const server = createShop();
  const browser = createShop();
  const container = document.createElement("div");
  const onRecoverableError = vi.fn();

  container.innerHTML = renderToString(
    <server.wrapper>
      <Page />
    </server.wrapper>,
  );
  expect(container.textContent).toBe("nothing");

  // Something is open already when this part of the page wakes up.
  browser.tact.subscribe(() => {});
  await browser.tact.start();
  browser.tact.show("premium");

  const root = await act(() =>
    hydrateRoot(
      container,
      <browser.wrapper>
        <Page />
      </browser.wrapper>,
      { onRecoverableError },
    ),
  );

  expect(onRecoverableError).not.toHaveBeenCalled();
  expect(container.textContent).toBe("premium");
  act(() => root.unmount());
});
