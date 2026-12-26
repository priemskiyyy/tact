import { expect, test as base } from "@playwright/test";
import type { Page } from "@playwright/test";

type Tab = {
  page: Page;
  press: (name: string) => Promise<void>;
  /** A good moment, and the calm after it. */
  save: () => Promise<void>;
  /** The names of all dialogs that are open. */
  dialogs: () => Promise<string[]>;
  /** What is written down. */
  saved: () => Promise<unknown>;
  /** As if everything that was written down had happened so many hours earlier. */
  wait: (hours: number) => Promise<void>;
};

type Fixtures = {
  /** Opens the shop in one more tab of the same browser, and waits until it is awake. */
  visit: () => Promise<Tab>;
};

const HOUR = 3_600_000;

const isAwake = () => window.tact !== undefined;

const createTab = (page: Page): Tab => {
  const press = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();

  const read = async () =>
    (await page.evaluate(() => localStorage.getItem("tact"))) ?? "null";

  return {
    page,
    press,
    save: async () => {
      await press("Save");
      // Longer than the pause of the shop.
      await page.waitForTimeout(120);
      await page.evaluate(() => window.tact.flush());
    },
    dialogs: () =>
      page
        .getByRole("dialog")
        .evaluateAll((all) =>
          all.map((one) => one.getAttribute("aria-label") ?? ""),
        ),
    saved: async () => {
      const saved: unknown = JSON.parse(await read());

      return saved;
    },
    wait: async (hours) => {
      const earlier: unknown = JSON.parse(
        await read(),
        (key, value: unknown) => {
          if (key === "last" && typeof value === "number") {
            return value - hours * HOUR;
          }

          return value;
        },
      );

      await page.evaluate((text) => {
        localStorage.setItem("tact", text);
      }, JSON.stringify(earlier));
    },
  };
};

export const test = base.extend<Fixtures>({
  visit: async ({ context }, use) => {
    const problems: string[] = [];

    context.on("console", (message) => {
      if (["error", "warning"].includes(message.type())) {
        problems.push(message.text());
      }
    });
    context.on("weberror", (error) => problems.push(String(error.error())));

    await use(async () => {
      const page = await context.newPage();

      await page.goto("/");
      await page.waitForFunction(isAwake);

      return createTab(page);
    });

    // Nobody wrote a warning, also not about a page that does not match the server.
    expect(problems).toEqual([]);
  },
});

export { expect };
