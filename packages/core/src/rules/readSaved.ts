import { createSaved } from "src/rules/createSaved";
import type { Kept } from "src/types/internal/Kept";
import type { Saved } from "src/types/internal/Saved";

type Fields = { [name: string]: unknown };

const isFields = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isTime = (value: unknown): value is number => Number.isFinite(value);

const isTimeOrNever = (value: unknown): value is number | null =>
  value === null || isTime(value);

const isMoment = (value: unknown): value is Saved["moments"][string] =>
  isFields(value) &&
  isTime(value["count"]) &&
  isTime(value["days"]) &&
  typeof value["day"] === "string";

const ENDS: unknown[] = [null, "yes", "later", "no"] satisfies Kept["end"][];

const isKept = (value: unknown): value is Kept =>
  isFields(value) &&
  typeof value["about"] === "string" &&
  isTime(value["times"]) &&
  ENDS.includes(value["end"]) &&
  isTimeOrNever(value["last"]);

const isHush = (value: unknown): value is Saved["quiet"][string] =>
  isFields(value) && isTime(value["from"]) && isTime(value["until"]);

const pick = <Value>(
  all: unknown,
  isValue: (one: unknown) => one is Value,
): { [name: string]: Value } => {
  if (!isFields(all)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(all).flatMap<[string, Value]>(([name, one]) => {
      if (!isValue(one)) {
        return [];
      }

      return [[name, one]];
    }),
  );
};

const parse = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    // Half of a file is no file.
    return null;
  }
};

/** What somebody else may have written, or half of it. What fits is taken, and the rest starts anew. */
export const readSaved = (text: string | null, now: number): Saved => {
  const file = text === null ? null : parse(text);

  if (!isFields(file) || file["version"] !== 1 || !isTime(file["since"])) {
    return createSaved(now);
  }

  return {
    version: 1,
    since: file["since"],
    last: isTime(file["last"]) ? file["last"] : null,
    moments: pick(file["moments"], isMoment),
    asks: pick(file["asks"], isKept),
    quiet: pick(file["quiet"], isHush),
  };
};
