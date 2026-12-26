import { readNeed } from "src/rules/readNeed";
import { readSpan } from "src/rules/readSpan";
import type { Ask } from "src/types/Ask";
import type { Need } from "src/types/internal/Need";
import type { Rule } from "src/types/internal/Rule";

const WORDS = {
  after: true,
  every: true,
  times: true,
  when: true,
  about: true,
  isUrgent: true,
  run: true,
} satisfies { [Word in keyof Required<Ask>]: true };

const refuse = (name: string, problem: string): never => {
  throw new Error(`Tact: "${name}" ${problem}`);
};

/** 1, 2, 3 or more, or nothing said about it. */
const isOften = (times = 1) => Number.isInteger(times) && times > 0;

/** Checks one ask. What is wrong is found when the app starts, and not in half a year. */
export const readRule = (name: string, ask: Ask, moments: string[]): Rule => {
  const { after = {}, every, times, when, about, isUrgent = false, run } = ask;

  // JavaScript puts names that are numbers first, and the order is what decides.
  if (/^(?:0|[1-9]\d*)$/.test(name)) {
    refuse(name, "is a number, and JavaScript would sort it. Write a word.");
  }

  for (const word of Object.keys(ask)) {
    if (!Object.hasOwn(WORDS, word)) {
      refuse(name, `has "${word}", and there is no such word.`);
    }
  }

  // The types say that nobody draws it, and without a `run` somebody would have to.
  if ("run" in ask && run === undefined) {
    refuse(
      name,
      "has a run that is not there. Leave the ask out where nothing can run.",
    );
  }

  if (every === undefined && times !== undefined) {
    refuse(name, "has times and no every. Without every it is asked once.");
  }

  if (!isOften(times)) {
    refuse(name, `is asked ${times} times. Write 1, 2, 3 or more.`);
  }

  if (isUrgent && when === undefined && about === undefined) {
    refuse(name, "is always urgent. Say when, or about what.");
  }

  const needs = Object.entries(after).flatMap<Need>(([moment, often]) => {
    if (often === undefined) {
      return [];
    }

    if (!moments.includes(moment)) {
      refuse(name, `waits for "${moment}", and there is no such moment.`);
    }

    return (
      readNeed(moment, often) ??
      refuse(name, `waits for "${moment}" ${often} times. Write 5 or "3 days".`)
    );
  });

  return {
    name,
    after: needs,
    every: every === undefined ? null : readSpan(every),
    times: times ?? null,
    when: when ?? null,
    about: about ?? null,
    isUrgent,
    run: run ?? null,
  };
};
