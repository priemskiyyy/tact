import { readRule } from "src/rules/readRule";
import type { Ask } from "src/types/Ask";
import type { ModelRule } from "src/types/testing/internal/ModelRule";

/** An ask of an app, for the simple version of the rules. */
export const toModelRule = (
  name: string,
  ask: Ask,
  moments: string[],
): ModelRule => {
  const rule = readRule(name, ask, moments);

  return {
    name,
    after: rule.after.map(({ moment, amount, unit }) => ({
      moment,
      often: amount,
      isInDays: unit === "days",
    })),
    every: rule.every?.length ?? null,
    times: rule.times,
    hasWhen: rule.when !== null,
    hasAbout: rule.about !== null,
    isUrgent: rule.isUrgent,
  };
};
