import { readRule } from "src/rules/readRule";
import { describe, expect, test } from "vitest";

const MOMENTS = ["opened", "saved"];

describe("a rule that is right", () => {
  test("has every word in it", () => {
    const when = () => true;
    const about = () => "2.5";

    const run = () => {};

    expect(
      readRule(
        "rating",
        {
          after: { opened: "3 days", saved: 5 },
          every: "1.5h",
          times: 2,
          when,
          about,
          isUrgent: true,
          run,
        },
        MOMENTS,
      ),
    ).toEqual({
      name: "rating",
      after: [
        { moment: "opened", often: "3 days", amount: 3, unit: "days" },
        { moment: "saved", often: 5, amount: 5, unit: "count" },
      ],
      every: { length: 5_400_000, text: "1.5h" },
      times: 2,
      when,
      about,
      isUrgent: true,
      run,
    });
  });

  test("may be empty, and may have a moment that is not asked for", () => {
    const bare = {
      name: "survey",
      after: [],
      every: null,
      times: null,
      when: null,
      about: null,
      isUrgent: false,
      run: null,
    };

    expect(readRule("survey", {}, MOMENTS)).toEqual(bare);
    expect(
      readRule("survey", { after: { saved: undefined } }, MOMENTS),
    ).toEqual(bare);
  });
});

describe("a rule that is wrong is found when the app starts", () => {
  const wrong: [string, unknown, string][] = [
    [
      "a",
      { after: { svaed: 1 } },
      'Tact: "a" waits for "svaed", and there is no such moment.',
    ],
    [
      "a",
      { every: "7days" },
      'Tact: "7days" is no time. Write "2s", "12h" or "7d".',
    ],
    [
      "a",
      { every: "1e3m" },
      'Tact: "1e3m" is no time. Write "2s", "12h" or "7d".',
    ],
    [
      "a",
      { every: "-1d" },
      'Tact: "-1d" is no time. Write "2s", "12h" or "7d".',
    ],
    ...[0, -1, 2.5, NaN, Infinity, "3", "3.5 days", "0 days", "days"].map(
      (often): [string, unknown, string] => [
        "a",
        { after: { saved: often } },
        `Tact: "a" waits for "saved" ${often} times. Write 5 or "3 days".`,
      ],
    ),
    ...[0, -1, 1.5, "2"].map((times): [string, unknown, string] => [
      "a",
      { every: "1d", times },
      `Tact: "a" is asked ${times} times. Write 1, 2, 3 or more.`,
    ]),
    [
      "a",
      { times: 2 },
      'Tact: "a" has times and no every. Without every it is asked once.',
    ],
    [
      "a",
      { isUrgent: true },
      'Tact: "a" is always urgent. Say when, or about what.',
    ],
    [
      "a",
      { run: undefined },
      'Tact: "a" has a run that is not there. Leave the ask out where nothing can run.',
    ],
    ["a", { evry: "1d" }, 'Tact: "a" has "evry", and there is no such word.'],
    [
      "7",
      {},
      'Tact: "7" is a number, and JavaScript would sort it. Write a word.',
    ],
  ];

  test.each(wrong)("%s: %j", (name, ask, message) => {
    // JavaScript, or a rule that came as JSON.
    expect(() => {
      Reflect.apply(readRule, undefined, [name, ask, MOMENTS]);
    }).toThrow(message);
  });
});
