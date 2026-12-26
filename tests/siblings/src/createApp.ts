import { Anchor } from "@priemskiyyy/anchor";
import { createMockAdapter as createMockSessions } from "@priemskiyyy/anchor/mock";
import { Beacon } from "@priemskiyyy/beacon";
import { appStore } from "@priemskiyyy/beacon-app-store";
import { Chime } from "@priemskiyyy/chime";
import { createMockAdapter as createMockNotifications } from "@priemskiyyy/chime/mock";
import { Flare } from "@priemskiyyy/flare";
import { createMockAdapter as createMockReporter } from "@priemskiyyy/flare/mock";
import { Iris, permission } from "@priemskiyyy/iris";
import { createMockAdapter as createMockPhone } from "@priemskiyyy/iris/mock";
import { entitlement, Perk } from "@priemskiyyy/perk";
import { createMockAdapter as createMockShop } from "@priemskiyyy/perk/mock";
import { Tact } from "@priemskiyyy/tact";
import { createTestClock, createTestStorage } from "@priemskiyyy/tact/testing";
import { event, Trace } from "@priemskiyyy/trace";
import { createMockAdapter as createMockAnalytics } from "@priemskiyyy/trace/mock";

const BUNDLE = "com.example.quotes";

/** What each library says, put into the rules. The names are those of the real ones, and the documentation shows the same. */
export const createApp = () => {
  const clock = createTestClock();

  const phone = createMockPhone({
    permissions: { savePhotos: "askable" },
    platform: "ios",
  });

  const notifications = createMockNotifications();

  notifications.permission.set("not-determined");

  const shop = createMockShop({ entitlements: { premium: "denied" } });
  const sessions = createMockSessions<{ name: string }>();
  const analytics = createMockAnalytics();
  const reporter = createMockReporter();
  const store = { version: "2.0.0" };
  const disk = { isFull: false };
  const memory = createTestStorage();

  const iris = new Iris({
    permissions: { savePhotos: permission({ reason: "Keep your quotes" }) },
    adapter: phone.adapter,
  });

  const chime = new Chime({ adapter: notifications.adapter, schema: {} });

  const perk = new Perk({
    adapter: shop.adapter,
    schema: { premium: entitlement() },
  });

  const anchor = new Anchor({ adapter: sessions.adapter });
  const flare = new Flare({ destinations: { errors: reporter.adapter } });

  const trace = new Trace({
    events: {
      ask_shown: event<{ ask: string; by: "tact" | "person" }>(),
      ask_answered: event<{ ask: string; answer: "yes" | "later" | "no" }>(),
    },
    destinations: { product: analytics.adapter },
  });

  const beacon = new Beacon({
    scope: {
      application: BUNDLE,
      environment: "production",
      platform: "ios",
      distribution: "app-store",
    },
    running: {
      native: () => ({
        identity: {
          status: "known",
          authority: BUNDLE,
          domain: "ios-build",
          value: "1",
        },
        label: "1.0.0",
        raw: { shortVersion: "1.0.0", buildNumber: "1" },
      }),
    },
    routes: {
      store: appStore({
        appId: "284882215",
        country: "de",
        linking: { openURL: async () => undefined },
        fetch: async () => ({
          results: [
            {
              trackId: 284882215,
              bundleId: BUNDLE,
              version: store.version,
              currentVersionReleaseDate: "2026-09-02T09:15:00Z",
            },
          ],
        }),
      }),
    },
  });

  const findUpdate = () => {
    const { observation } = beacon.route("store").state.get();

    if (observation.status !== "available") {
      return null;
    }

    return observation.offer.release.order;
  };

  /** Whether a prompt can still help. What is unknown is no yes. */
  const canNotify = () => {
    const { authorization, canAsk } = chime.permissions.get();

    if (authorization === "denied") {
      return canAsk !== "no";
    }

    return authorization === "not-determined";
  };

  const tact = new Tact({
    moments: ["opened", "saved"],
    asks: {
      update: { about: findUpdate, every: "3d", times: 3, isUrgent: true },
      notifications: {
        after: { saved: 1 },
        when: canNotify,
        every: "7d",
        times: 3,
      },
      photos: {
        after: { saved: 2 },
        when: () => iris.permission("savePhotos").get().status === "askable",
      },
      premium: {
        after: { saved: 5 },
        when: () => perk.entitlement("premium").get() === "denied",
        every: "14d",
        times: 3,
      },
    },
    storage: {
      ...memory,
      setItem: (key, value) => {
        if (disk.isFull) {
          throw new Error("The disk is full.");
        }

        return memory.setItem(key, value);
      },
    },
    clock: clock.clock,
    onEvent: (said) => trace.track(`ask_${said.type}`, said),
    onError: (error) => flare.capture(error),
  });

  return {
    anchor,
    beacon,
    chime,
    flare,
    iris,
    perk,
    tact,
    trace,
    clock,
    mocks: {
      analytics,
      disk,
      notifications,
      phone,
      reporter,
      sessions,
      shop,
      store,
    },
  };
};
