import { createApp } from "src/createApp";
import { expect, test } from "vitest";

type App = ReturnType<typeof createApp>;

const DAY = 86_400_000;

/** The other libraries answer in promises that this clock does not know. */
const settle = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 5);
  });

const signIn = async ({ anchor, mocks }: App, subject: string) => {
  await anchor.start();
  mocks.sessions.push({
    status: "signed-in",
    principal: { authority: "quotes", subject, tenant: null },
    user: { name: subject },
    context: null,
    guest: false,
    impersonated: false,
  });
  await settle();

  const session = anchor.session.get();

  if (session.status !== "signed-in") {
    throw new Error("Nobody is signed in.");
  }

  return session.session;
};

/** Somebody who came yesterday, so that the first day is over. */
const open = async () => {
  const app = createApp();
  const { principal } = await signIn(app, "ann");

  app.flare.start();
  app.trace.start();
  app.beacon.start();
  app.tact.subscribe(() => {});
  await app.tact.start(principal.subject);
  await app.clock.pass(DAY, settle);

  return app;
};

const save = async ({ clock, tact }: App, times = 1) => {
  for (let time = 0; time < times; time += 1) {
    tact.moment("saved");
  }

  await clock.pass(1_000, settle);

  return tact.now();
};

test("Chime: notifications come where a prompt can help, and not before Chime knows", async () => {
  const app = await open();

  expect(app.chime.permissions.get().authorization).toBe("unknown");
  expect(await save(app)).toBeNull();

  await app.chime.start();
  await app.chime.permissions.refresh();

  expect(await save(app)).toMatchObject({ name: "notifications" });
});

test("Chime: whoever refused in the prompt of the system is asked for no more", async () => {
  const app = await open();

  await app.chime.start();
  await app.chime.permissions.refresh();
  (await save(app))?.answer("yes");
  app.mocks.notifications.permission.answer("denied");
  await app.chime.permissions.request();
  await app.clock.pass(30 * DAY, settle);

  expect(app.chime.permissions.get()).toMatchObject({
    authorization: "denied",
    canAsk: "no",
  });
  expect(await save(app)).toBeNull();
  expect(await app.tact.explain()).toMatchObject({
    notifications: { status: "waits", rule: "when" },
  });
});

test("Iris: a permission comes where a prompt can help, and not before Iris knows", async () => {
  const app = await open();

  expect(app.iris.permission("savePhotos").get().status).toBe("unknown");
  expect(await save(app, 2)).toBeNull();

  await app.iris.start();

  expect(await save(app)).toMatchObject({ name: "photos" });
});

test("Iris: a permission that is blocked for good is asked for no more", async () => {
  const app = await open();

  await app.iris.start();

  const asked = app.iris.permission("savePhotos").ensure();

  await app.mocks.phone.prompts.answer("refuse for good");
  await asked;

  expect(app.iris.permission("savePhotos").get().status).toBe("blocked");
  expect(await save(app, 2)).toBeNull();
  expect(await app.tact.explain()).toMatchObject({
    photos: { status: "waits", rule: "when" },
  });
});

test("Perk: what is unknown is not denied, so nobody who paid sees an offer while it loads", async () => {
  const app = await open();

  expect(await save(app, 5)).toBeNull();

  await app.perk.start({ identity: "ann" });

  expect(await save(app)).toMatchObject({ name: "premium" });
});

test("Perk: whoever bought premium is not asked again, and nobody told Tact", async () => {
  const app = await open();

  await app.perk.start({ identity: "ann" });
  (await save(app, 5))?.answer("yes");
  app.mocks.shop.entitlements.set("premium", "granted");
  app.mocks.shop.update();
  await app.clock.pass(20 * DAY, settle);

  expect(app.perk.entitlement("premium").get()).toBe("granted");
  expect(await save(app)).toBeNull();
});

test("Beacon: a version that was refused stays away, and the next one is asked anew", async () => {
  const app = await open();

  await app.beacon.route("store").check();

  const first = await save(app);

  expect(first).toMatchObject({ name: "update", about: "2.0.0" });

  first?.answer("no");
  await app.clock.pass(30 * DAY, settle);

  expect(await save(app)).toBeNull();

  app.mocks.store.version = "2.1.0";
  await app.beacon.route("store").check();

  expect(await save(app)).toMatchObject({ name: "update", about: "2.1.0" });
});

test("Anchor: the subject stays the same after a restart, and the key of a session does not", async () => {
  const before = await signIn(createApp(), "ann");
  const after = await signIn(createApp(), "ann");

  expect(after.principal.subject).toBe(before.principal.subject);
  expect(after.key).not.toBe(before.key);
});

test("Anchor: another account has its own counts", async () => {
  const app = await open();

  await app.chime.start();
  await app.chime.permissions.refresh();
  (await save(app))?.answer("no");

  const { principal } = await signIn(app, "ben");

  await app.tact.start(principal.subject);
  await app.clock.pass(DAY, settle);

  expect(await save(app)).toMatchObject({ name: "notifications" });
});

test("Trace gets each event with its own properties", async () => {
  const app = await open();

  await app.chime.start();
  await app.chime.permissions.refresh();
  (await save(app))?.answer("later");
  await settle();

  expect(
    app.mocks.analytics.tracks.map(({ event }) => [
      event.name,
      event.properties,
    ]),
  ).toMatchObject([
    ["ask_shown", { ask: "notifications", by: "tact" }],
    ["ask_answered", { ask: "notifications", answer: "later" }],
  ]);
});

test("Flare gets what went wrong", async () => {
  const app = await open();

  app.mocks.disk.isFull = true;
  await save(app);
  await settle();

  expect(app.mocks.reporter.submissions[0]?.report).toMatchObject({
    kind: "exception",
    exception: { message: "The disk is full." },
  });
});
