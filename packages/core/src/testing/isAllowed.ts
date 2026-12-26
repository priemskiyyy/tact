import type { ModelRule } from "src/types/testing/internal/ModelRule";
import type { Page } from "src/types/testing/internal/Page";

type Question = {
  diary: Page[];
  rule: ModelRule;
  now: number;
  gap: number;
  grace: number;
  isSensible: boolean;
  about: string | null;
};

type AskPage = Extract<Page, { about: string }>;

const isAfter = (rule: ModelRule, diary: Page[]) =>
  rule.after.every(({ moment, often, isInDays }) => {
    const pages = diary.filter(
      (page) => page.what === "moment" && page.name === moment,
    );

    const days = new Set(pages.map(({ now }) => new Date(now).toDateString()));

    return (isInDays ? days.size : pages.length) >= often;
  });

/** The story of this ask since it is about this thing. What came before counts only for `every`. */
const readChapter = (story: AskPage[], about: string) => {
  const chapter: AskPage[] = [];

  for (const page of [...story].reverse()) {
    if (page.about !== about) {
      break;
    }

    chapter.unshift(page);
  }

  return chapter;
};

/**
 * The rules a second time, in the slowest and simplest way: a diary of
 * everything that happened, read from the first page each time. It shares no
 * line with `rules/`. Where the two disagree, one of them is wrong. The proof
 * of Tact asks it, and so does `stress`.
 */
export const isAllowed = ({
  diary,
  rule,
  now,
  gap,
  grace,
  isSensible,
  about,
}: Question) => {
  const isWithin = (span: number) => (page: Page) => now - page.now < span;

  const isHushed = diary.some(
    (page) => page.what === "hushed" && page.now + page.span > now,
  );

  if (about === null || !isSensible || isHushed || !isAfter(rule, diary)) {
    return false;
  }

  const story = diary.filter(
    (page): page is AskPage => "about" in page && page.name === rule.name,
  );

  const chapter = readChapter(story, about);
  const shown = chapter.filter(({ what }) => what === "shown");

  // One of these anywhere in the chapter is the end of it, whatever was said after it.
  const ends = rule.hasWhen ? ["no"] : ["no", "yes"];

  if (
    chapter.some((page) => page.what === "said" && ends.includes(page.answer))
  ) {
    return false;
  }

  if (shown.length >= (rule.times ?? (rule.every === null ? 1 : Infinity))) {
    return false;
  }

  const showings = diary.filter((page) => page.what === "shown");

  if (
    showings
      .filter(({ name }) => name === rule.name)
      .some(isWithin(rule.every ?? 0))
  ) {
    return false;
  }

  // The first page is the one on which somebody came.
  const isNew = diary.slice(0, 1).some(isWithin(grace));

  return rule.isUrgent || (!isNew && !showings.some(isWithin(gap)));
};
