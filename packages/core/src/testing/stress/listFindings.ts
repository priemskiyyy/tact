import type { Seen } from "src/types/testing/Seen";

/** One sentence for each ask that came against the rules. `lives` has one list for each person. */
export const listFindings = (names: string[], lives: Seen[][]) => {
  const all = lives.flatMap((wrong, index) =>
    wrong.map((one) => ({ ...one, person: index + 1 })),
  );

  return names.flatMap((name) => {
    const [first, ...more] = all.filter(({ ask }) => ask === name);

    if (first === undefined) {
      return [];
    }

    return [
      `"${name}" came against your rules, first to person ${first.person} on day ${first.day}, and ${more.length} times more. Either the storage forgets, or Tact is wrong.`,
    ];
  });
};
