import { findKept } from "src/rules/findKept";
import { findOwn } from "src/rules/findOwn";
import type { Pace } from "src/types/internal/Pace";
import type { Rule } from "src/types/internal/Rule";
import type { Saved } from "src/types/internal/Saved";
import type { Verdict } from "src/types/Verdict";

type Case = {
  rule: Rule;
  saved: Saved;
  now: number;
  /** `null` is nothing to ask about. */
  about: string | null;
  /** What `when` said. */
  isSensible: boolean;
  pace: Pace;
  /** Why it is quiet, for as long as the app is open. */
  noise: string[];
};

type Waits = Extract<Verdict, { status: "waits" }>;
type Over = Extract<Verdict, { status: "over" }>;

const waits = (
  rule: Waits["rule"],
  why: string,
  until: number | null = null,
): Verdict => ({
  status: "waits",
  rule,
  why,
  until: until === null ? null : new Date(until),
});

const isOver = (rule: Over["rule"], why: string): Verdict => ({
  status: "over",
  rule,
  why,
});

/** Whether a popup may be shown now, and why not. No clock, no promise and no storage. */
export const judge = ({
  rule,
  saved,
  now,
  about,
  isSensible,
  pace: { gap, grace },
  noise,
}: Case): Verdict => {
  if (about === null) {
    return waits("about", "there is nothing to ask about");
  }

  if (!isSensible) {
    return waits("when", "it makes no sense now");
  }

  const { times, end, last } = findKept(saved, rule.name, about);
  const { every } = rule;

  if (end === "no") {
    return isOver("answer", "the answer was no");
  }

  // Where `when` is there, it knows better: a yes to premium is no purchase yet.
  if (end === "yes" && rule.when === null) {
    return isOver("answer", "the answer was yes");
  }

  if (times > 0 && every === null) {
    return isOver("once", "it was asked once");
  }

  if (rule.times !== null && times >= rule.times) {
    return isOver("times", `it was asked ${times} of ${rule.times} times`);
  }

  for (const { moment, often, amount, unit } of rule.after) {
    const seen = findOwn(saved.moments, moment)?.[unit] ?? 0;

    if (seen < amount) {
      return waits("after", `${moment}: ${seen} of ${often}`);
    }
  }

  if (every !== null && last !== null && now < last + every.length) {
    return waits(
      "every",
      `it was asked less than ${every.text} ago`,
      last + every.length,
    );
  }

  if (noise.length > 0) {
    return waits("quiet", `quiet: ${noise.join(", ")}`);
  }

  for (const [why, { until }] of Object.entries(saved.quiet)) {
    if (now < until) {
      return waits("quiet", `quiet: ${why}`, until);
    }
  }

  if (rule.isUrgent) {
    return { status: "ready" };
  }

  if (now < saved.since + grace.length) {
    return waits(
      "grace",
      "somebody new is left alone",
      saved.since + grace.length,
    );
  }

  if (saved.last !== null && now < saved.last + gap.length) {
    return waits(
      "gap",
      `something was shown less than ${gap.text} ago`,
      saved.last + gap.length,
    );
  }

  return { status: "ready" };
};
