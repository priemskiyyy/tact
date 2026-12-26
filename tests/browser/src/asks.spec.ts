import { expect, test } from "src/page.fixture";

test("a page from a server wakes up without a warning, and nothing pops up", async ({
  visit,
}) => {
  const { dialogs } = await visit();

  expect(await dialogs()).toEqual([]);
});

test("a good moment, a pause, and then one dialog that counts once", async ({
  visit,
}) => {
  const { page, press, dialogs, save, saved } = await visit();

  // The pause of the shop has 30 ms. Time stands still, or a slow machine would look too late.
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 1_000);
  await press("Save");
  await page.clock.runFor(29);
  expect(await dialogs()).toEqual([]);

  await page.clock.runFor(1);
  await expect.poll(dialogs).toEqual(["News"]);
  await page.clock.resume();
  expect(await saved()).toMatchObject({ asks: { news: { times: 1 } } });

  await save();
  expect(await dialogs()).toEqual(["News"]);
});

test("whoever loads the page again instead of answering is not asked again", async ({
  visit,
}) => {
  const { page, dialogs, save } = await visit();

  await save();
  expect(await dialogs()).toEqual(["News"]);

  await page.reload();
  await page.waitForFunction(() => window.tact !== undefined);
  await save();
  expect(await dialogs()).toEqual([]);
});

test("of two tabs only one asks, and both count", async ({ visit }) => {
  const one = await visit();
  const two = await visit();

  await two.save();
  await one.save();
  expect(await one.dialogs()).toEqual([]);
  expect(await two.dialogs()).toEqual(["News"]);

  await two.press("Later");
  expect(await two.dialogs()).toEqual([]);
  expect(await one.saved()).toMatchObject({
    moments: { saved: { count: 2 } },
    asks: { news: { times: 1, end: "later" } },
  });
});

test("a tab in the background asks nobody, and asks when somebody is back soon", async ({
  visit,
}) => {
  const { page, dialogs, save } = await visit();

  // Playwright keeps each tab in the foreground, so this one only says that it is not.
  const look = (state: DocumentVisibilityState) =>
    page.evaluate((now) => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => now,
      });
    }, state);

  await look("hidden");
  await save();
  expect(await dialogs()).toEqual([]);

  await look("visible");
  await expect.poll(dialogs, { timeout: 3_000 }).toEqual(["News"]);
});

test("nothing comes in a call, and the next good moment after it asks", async ({
  visit,
}) => {
  const { page, press, dialogs, save } = await visit();

  await press("Ring");
  await save();
  expect(await dialogs()).toEqual([]);

  await press("Ring");
  await page.waitForTimeout(120);
  expect(await dialogs()).toEqual([]);

  await save();
  expect(await dialogs()).toEqual(["News"]);
});

test("whoever draws is gone: it is over, and a button says what is missing", async ({
  visit,
}) => {
  const { page, press, dialogs, save } = await visit();

  await save();
  await press("Mount");
  await expect
    .poll(() => page.evaluate(() => window.tact.now()), { timeout: 3_000 })
    .toBeNull();
  expect(await page.evaluate(() => window.seen.events)).toEqual([
    "shown news",
    "answered news",
  ]);

  await press("Go premium");
  expect(await page.evaluate(() => window.seen.events.at(-1))).toBe(
    'Error: Tact: nobody draws "premium". Mount the component with useAsk.',
  );

  await press("Mount");
  expect(await dialogs()).toEqual([]);
});

test("a page that loads uses nothing up, and keeps what was open however long it takes", async ({
  visit,
}) => {
  const { page, press, dialogs, save } = await visit();

  await press("Load");
  await save();
  expect(await page.evaluate(() => window.seen.events)).toEqual([]);

  await expect(page.getByText("Loaded")).toBeVisible();
  await save();
  expect(await dialogs()).toEqual(["News"]);

  await press("Load");
  await expect(page.getByText("Loaded")).toBeHidden();
  await expect(page.getByText("Loaded")).toBeVisible();
  expect(await dialogs()).toEqual(["News"]);
  expect(await page.evaluate(() => window.seen.events)).toEqual(["shown news"]);
});

test("a button opens it at once, a no is kept, and a moment renders nothing again", async ({
  visit,
}) => {
  const { page, press, dialogs, save, saved, wait } = await visit();

  await press("Go premium");
  expect(await dialogs()).toEqual(["Premium"]);

  await press("No");
  await page.evaluate(() => window.tact.answer("news", "no"));
  await page.evaluate(() => window.tact.flush());
  expect(await saved()).toMatchObject({ asks: { premium: { end: "no" } } });

  await wait(24);
  await page.evaluate(() => {
    window.seen.asks = 0;
    window.seen.page = 0;
  });
  await save();
  await save();
  expect(await dialogs()).toEqual([]);
  expect(await page.evaluate(() => window.seen)).toMatchObject({
    asks: 0,
    page: 0,
  });
});

test("hours later the next one comes, and the one before it does not", async ({
  visit,
}) => {
  const { press, dialogs, save, wait } = await visit();

  await save();
  await press("Later");
  await save();
  expect(await dialogs()).toEqual([]);

  // Longer than the gap, and not as long as `every`.
  await wait(1.5);
  await save();
  expect(await dialogs()).toEqual(["Premium"]);
});
