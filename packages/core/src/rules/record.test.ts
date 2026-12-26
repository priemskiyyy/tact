import { createSaved } from "src/rules/createSaved";
import { record } from "src/rules/record";
import { settle } from "src/rules/settle";
import type { Fact } from "src/types/internal/Fact";
import type { Saved } from "src/types/internal/Saved";
import { describe, expect, test } from "vitest";

const HOUR = 3_600_000;

const play = (saved: Saved, ...facts: [Fact, number][]) =>
  facts.reduce((one, [fact, now]) => record(one, fact, now), saved);

const shown = (ask: string, about = ""): Fact => ({
  type: "shown",
  ask,
  about,
});

const answered = (ask: string, answer: "yes" | "later" | "no"): Fact => ({
  type: "answered",
  ask,
  about: "",
  answer,
});

/** What takes a showing back that was written over `before`. */
const unseen = (before: Saved, ask: string, about = ""): Fact => ({
  type: "unseen",
  ask,
  about,
  before: before.asks[ask] ?? null,
  last: before.last,
});

describe("a showing that nobody saw", () => {
  const empty = createSaved(0);
  const asked = play(empty, [shown("mail"), 1], [answered("mail", "later"), 2]);

  test("is gone without a trace", () => {
    expect(
      play(empty, [shown("premium"), 5], [unseen(empty, "premium"), 6]),
    ).toEqual(empty);
    expect(play(asked, [shown("mail"), 5], [unseen(asked, "mail"), 6])).toEqual(
      asked,
    );
  });

  test("leaves the answer that somebody gave in between", () => {
    expect(
      play(
        empty,
        [shown("premium"), 5],
        [shown("premium"), 6],
        [answered("premium", "no"), 7],
        [unseen(empty, "premium"), 8],
      ),
    ).toMatchObject({
      last: 6,
      asks: { premium: { times: 1, end: "no", last: 6 } },
    });
  });

  test("leaves a showing of something else in between", () => {
    expect(
      play(
        empty,
        [shown("premium"), 5],
        [shown("mail"), 6],
        [unseen(empty, "premium"), 7],
      ),
    ).toMatchObject({ last: 6, asks: { mail: { times: 1, last: 6 } } });
  });

  test("leaves something new that was asked in between", () => {
    const later = play(
      empty,
      [shown("update", "2.5"), 5],
      [shown("update", "2.6"), 6],
      [unseen(empty, "update", "2.5"), 7],
    );

    expect(later.asks).toEqual({
      update: { about: "2.6", times: 1, end: null, last: 6 },
    });
  });

  test("brings back what was asked before the new thing", () => {
    const before = play(
      empty,
      [shown("update", "2.5"), 1],
      [{ type: "answered", ask: "update", about: "2.5", answer: "no" }, 2],
    );

    expect(
      play(
        before,
        [shown("update", "2.6"), 5],
        [unseen(before, "update", "2.6"), 6],
      ),
    ).toEqual(before);
  });

  test("of an account that was deleted in between is nothing", () => {
    expect(record(empty, unseen(asked, "mail"), 5)).toEqual(empty);
  });
});

describe("what is written late", () => {
  test("does not make the last showing older", () => {
    expect(
      play(createSaved(0), [shown("mail"), 9], [shown("premium"), 5]),
    ).toMatchObject({ last: 9 });
    expect(
      play(createSaved(0), [shown("mail"), 9], [shown("mail"), 5]),
    ).toMatchObject({ last: 9, asks: { mail: { times: 2, last: 9 } } });
  });
});

describe("days", () => {
  const DAY = 24 * HOUR;
  const saved: Fact = { type: "moment", moment: "saved" };

  test("count forward, and one that comes again after a flight is the same", () => {
    const first = Date.UTC(2027, 0, 2, 12);

    expect(
      play(
        createSaved(0),
        [saved, first],
        [saved, first],
        [saved, first - DAY],
        [saved, first],
        [saved, first + DAY],
      ).moments,
    ).toEqual({ saved: { count: 5, days: 2, day: "2027-01-03" } });
  });

  test("a flight to the west does not make two days of one", () => {
    const first = Date.UTC(2027, 0, 2, 1);
    const before = play(createSaved(0), [saved, first]);

    // They land, and it is yesterday again.
    const landed = settle(before, first - 12 * HOUR);

    expect(play(landed, [saved, first]).moments["saved"]).toMatchObject({
      days: 1,
    });
  });

  test("a phone that wakes up in 1970 still knows the last day", () => {
    const now = Date.UTC(2027, 0, 2, 12);
    const saved3 = play(createSaved(0), [saved, now]);

    expect(settle(saved3, 0)).toEqual(saved3);
  });

  test("a phone that was in the future for a day counts on", () => {
    const now = Date.UTC(2027, 0, 2, 12);
    const wrong = play(createSaved(0), [saved, now + 900 * DAY]);

    expect(
      play(settle(wrong, now), [saved, now + DAY]).moments["saved"],
    ).toEqual({ count: 2, days: 2, day: "2027-01-03" });
  });
});

test("a short quiet does not end a long one", () => {
  const saved = play(
    createSaved(0),
    [{ type: "hushed", why: "crash", span: HOUR }, 1],
    [{ type: "hushed", why: "crash", span: 5 }, 2],
  );

  expect(saved.quiet.crash).toMatchObject({ until: 1 + HOUR });
});

describe("names that every object has", () => {
  test("are names like all others", () => {
    const saved = play(
      createSaved(0),
      [{ type: "moment", moment: "constructor" }, 1],
      [shown("toString"), 2],
      [{ type: "hushed", why: "valueOf", span: HOUR }, 3],
    );

    expect(saved).toMatchObject({
      moments: { constructor: { count: 1, days: 1 } },
      asks: { toString: { times: 1 } },
      quiet: { valueOf: { from: 3, until: 3 + HOUR } },
    });
  });
});

test("a fact that nobody wrote a rule for does not pass in silence", () => {
  // It does not compile either, so only JavaScript gets here.
  expect(() => {
    Reflect.apply(record, undefined, [createSaved(0), { type: "new" }, 1]);
  }).toThrow('Tact: nobody expected {"type":"new"}.');
});
