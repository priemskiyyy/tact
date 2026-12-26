import { createTestClock } from "src/testing/createTestClock";
import { Diary } from "src/testing/stress/Diary";
import type { Scene } from "src/types/testing/internal/Scene";
import { expect, test } from "vitest";

const HOUR = 3_600_000;

const createDiary = (changes: Partial<Scene> = {}) => {
  const time = createTestClock();

  const diary = new Diary({
    clock: time.clock,
    rules: ["news", "rating"].map((name) => ({
      name,
      after: [],
      every: HOUR,
      times: null,
      hasWhen: true,
      hasAbout: true,
      isUrgent: false,
    })),
    gap: 0,
    grace: 0,
    getDay: () => 1,
    isSensible: () => true,
    isDrawn: (name) => name === "news",
    readAbout: () => "2.5",
    ...changes,
  });

  const show = (ask: string) => {
    diary.hear({ type: "shown", ask, by: "tact" });

    return diary.wrong.map((one) => one.ask);
  };

  return { diary, show, pass: time.pass };
};

test("what is allowed is seen, and is not wrong", () => {
  const { diary, show } = createDiary();

  expect(show("news")).toEqual([]);
  expect(diary.seen).toEqual([{ day: 1, ask: "news" }]);
});

test("two at once, until somebody answers or the app is closed", async () => {
  const { diary, show, pass } = createDiary();

  show("news");

  expect(show("rating")).toEqual(["rating"]);

  diary.hear({ type: "answered", ask: "news", answer: "later" });
  await pass(HOUR);

  expect(show("rating")).toEqual(["rating"]);
  expect(show("news")).toEqual(["rating"]);

  diary.close();
  await pass(HOUR);

  expect(show("news")).toEqual(["rating"]);
});

test("a card of the system is never open", async () => {
  const { show } = createDiary();

  show("rating");

  expect(show("news")).toEqual([]);
});

test("what a button opens is no choice of Tact, and counts", () => {
  const { diary, show } = createDiary();

  diary.hear({ type: "shown", ask: "news", by: "person" });
  diary.close();

  expect(diary.seen).toEqual([]);
  expect(show("news")).toEqual(["news"]);
});

test("in a call, where it makes no sense, with nothing to ask, and what nobody knows", () => {
  const calling = createDiary();

  calling.diary.call({ isCalling: true });

  expect(calling.show("news")).toEqual(["news"]);
  expect(createDiary({ isSensible: () => false }).show("news")).toEqual([
    "news",
  ]);
  expect(createDiary({ readAbout: () => null }).show("news")).toEqual(["news"]);
  expect(createDiary().show("nothing")).toEqual(["nothing"]);
});
