// Mistakes that somebody could make in this code. The tests have to notice each of them. See mutate.mjs.

const CORE = "packages/core/src";
const TACT = `${CORE}/Tact.ts`;
const APP = `${CORE}/internal/App.ts`;
const MEMORY = `${CORE}/internal/Memory.ts`;
const LIMIT = `${CORE}/internal/withLimit.ts`;
const JUDGE = `${CORE}/rules/judge.ts`;
const RECORD = `${CORE}/rules/record.ts`;
const KEPT = `${CORE}/rules/findKept.ts`;
const OWN = `${CORE}/rules/findOwn.ts`;
const SETTLE = `${CORE}/rules/settle.ts`;
const TRUST = `${CORE}/rules/trustTime.ts`;
const WITHIN = `${CORE}/internal/isWithin.ts`;
const READ_SAVED = `${CORE}/rules/readSaved.ts`;
const READ_RULE = `${CORE}/rules/readRule.ts`;
const READ_NEED = `${CORE}/rules/readNeed.ts`;
const READ_SPAN = `${CORE}/rules/readSpan.ts`;
const READ_PAUSE = `${CORE}/rules/readPause.ts`;
const ATTACK = `${CORE}/testing/attack.ts`;
const ANSWERS = `${CORE}/testing/replaceAnswers.ts`;
const ATTACK_STORAGE = `${CORE}/testing/attackStorage.ts`;
const MODEL = `${CORE}/testing/isAllowed.ts`;
const STRESS = `${CORE}/testing/stress.ts`;
const CHANCE = `${CORE}/testing/stress/createChance.ts`;
const DIARY = `${CORE}/testing/stress/Diary.ts`;
const LIFE = `${CORE}/testing/stress/liveOne.ts`;

const HOOKS = "packages/react/src/hooks";
const USE_ASK = `${HOOKS}/useAsk.ts`;
const IS_IN_BACKGROUND = "packages/react/src/utils/isInBackground.native.ts";

export const mutants = [
  // ---- The rules.
  {
    name: "no is not final",
    file: JUDGE,
    before: 'if (end === "no") {',
    after: 'if (end === "no" && times < 0) {',
  },
  {
    name: "a later behind a button takes a no back",
    file: RECORD,
    before: 'if (before === "no" || answer === "later") {',
    after: 'if (before === "no" && answer === "yes") {',
  },
  {
    name: "a yes behind a button takes a no back",
    file: RECORD,
    before: 'if (before === "no" || answer === "later") {',
    after: 'if (answer === "later") {',
  },
  {
    name: "the second version hears only a yes",
    file: MODEL,
    before: 'const ends = rule.hasWhen ? ["no"] : ["no", "yes"];',
    after: 'const ends = rule.hasWhen ? [] : ["yes"];',
  },
  {
    name: "a yes without a purchase is the end",
    file: JUDGE,
    before: 'if (end === "yes" && rule.when === null) {',
    after: 'if (end === "yes") {',
  },
  {
    name: "once is for ever",
    file: JUDGE,
    before: "if (times > 0 && every === null) {",
    after: "if (times < 0 && every === null) {",
  },
  {
    name: "one time too many",
    file: JUDGE,
    before: "times >= rule.times",
    after: "times > rule.times",
  },
  {
    name: "every is ignored",
    file: JUDGE,
    before: "last !== null && now < last + every.length",
    after: "last !== null && now < last",
  },
  {
    name: "every is a moment too long",
    file: JUDGE,
    before: "last !== null && now < last + every.length",
    after: "last !== null && now <= last + every.length",
  },
  {
    name: "urgent waits",
    file: JUDGE,
    before: "if (rule.isUrgent) {",
    after: "if (rule.isUrgent && times < 0) {",
  },
  {
    name: "urgent breaks into a call",
    file: JUDGE,
    before: "if (noise.length > 0) {",
    after: "if (noise.length > 0 && !rule.isUrgent) {",
  },
  {
    name: "explain does not know of a call",
    file: JUDGE,
    before: "if (noise.length > 0) {",
    after: "if (noise.length < 0) {",
  },
  {
    name: "no quiet after a crash",
    file: JUDGE,
    before: "if (now < until) {",
    after: "if (now < until - until) {",
  },
  {
    name: "somebody new is asked at once",
    file: JUDGE,
    before: "if (now < saved.since + grace.length) {",
    after: "if (now < saved.since) {",
  },
  {
    name: "no gap",
    file: JUDGE,
    before: "saved.last !== null && now < saved.last + gap.length",
    after: "saved.last !== null && now < saved.last",
  },
  {
    name: "one time too few before it",
    file: JUDGE,
    before: "if (seen < amount) {",
    after: "if (seen < amount - 1) {",
  },
  {
    name: "the wrong date for the gap",
    file: JUDGE,
    before: `ago\`,
      saved.last + gap.length,`,
    after: `ago\`,
      saved.last + grace.length,`,
  },
  {
    name: "something new does not wait",
    file: KEPT,
    before: "last: kept?.last ?? null",
    after: "last: null",
  },
  {
    name: "a new version is not asked about",
    file: KEPT,
    before: "if (kept?.about === about) {",
    after: "if (kept !== undefined) {",
  },
  {
    name: "a name that every object has",
    file: OWN,
    before: "!Object.hasOwn(all, name)",
    after: "!(name in all)",
  },
  {
    name: "each time is a day",
    file: RECORD,
    before: "days: day > last ? days + 1 : days,",
    after: "days: days + 1,",
  },
  {
    name: "whoever flies west has two days in one",
    file: RECORD,
    before: "        day: day > last ? day : last,",
    after: "        day,",
  },
  {
    name: "a phone that was in the future counts no days until then",
    file: SETTLE,
    before: "day: moment.day > latest ? getDay(now) : moment.day",
    after: "day: moment.day",
  },
  {
    name: "a flight to the west makes two days of one",
    file: SETTLE,
    before: "getDay(now + DAY)",
    after: "getDay(now)",
  },
  {
    name: "a phone in 1970 forgets when it asked",
    file: SETTLE,
    before: "if (now < EARLIEST) {",
    after: "if (now < 0) {",
  },
  {
    name: "a phone in 1970 asks",
    file: TACT,
    before: "if (this.#clock.now() < EARLIEST) {",
    after: "if (this.#clock.now() < 0) {",
  },
  {
    name: "an answer from another screen is about nothing",
    file: TACT,
    before: "    const about = subject.id;",
    after: "    const about = '';",
  },
  {
    name: "a popup takes the place of what a listener opened",
    file: TACT,
    before: `    // Whoever heard of the answer may have opened something else.
    if (this.#findOpen() !== null) {`,
    after: "    if (this.#findOpen()?.name === name) {",
  },
  {
    name: "a listener that is a promise breaks alone",
    file: "packages/core/src/internal/callOut.ts",
    before: "  await run();",
    after: "  run();",
  },
  {
    name: "a short quiet ends a long one",
    file: RECORD,
    before: "until: Math.max(now + fact.span, until)",
    after: "until: now + fact.span",
  },
  {
    name: "a no is lost when its showing is taken back",
    file: RECORD,
    before: "const isUntouched = kept.times === times + 1 && kept.end === end;",
    after: "const isUntouched = kept.times === times + 1 || kept.end !== end;",
  },
  {
    name: "a showing that is taken back still counts",
    file: RECORD,
    before: "times: Math.max(0, kept.times - 1)",
    after: "times: kept.times",
  },
  {
    name: "a showing that is taken back still holds the gap",
    file: RECORD,
    before: "    asks,\n    last: shown.reduce(",
    after: "    asks,\n    last: [saved.last, ...shown].reduce(",
  },
  {
    name: "what is written late makes the last showing older",
    file: RECORD,
    before: "const last = Math.max(now, saved.last ?? now);",
    after: "const last = now;",
  },
  {
    name: "a wrong clock waits for years",
    file: TRUST,
    before: "return Math.min(time, now);",
    after: "return time;",
  },
  {
    name: "what was said in 1970 is over",
    file: TRUST,
    before: "  if (time < EARLIEST) {\n    return now;\n  }\n",
    after: "",
  },
  {
    name: "a clock in 1970 forgets what waits for the storage",
    file: TRUST,
    before: "  if (now < EARLIEST) {\n    return time;\n  }\n",
    after: "",
  },
  {
    name: "a wrong clock is quiet for years",
    file: SETTLE,
    before: "const until = hush.until - (hush.from - from);",
    after: "const { until } = hush;",
  },
  {
    name: "a quiet that is over is kept for ever",
    file: SETTLE,
    before: "if (until <= now) {",
    after: "if (until < 0) {",
  },
  {
    name: "a broken file is taken as it is",
    file: READ_SAVED,
    before: 'isTimeOrNever(value["last"])',
    after: 'isTimeOrNever(value["times"])',
  },
  {
    name: "a file of another version is taken",
    file: READ_SAVED,
    before: 'file["version"] !== 1 ||',
    after: 'file["version"] === 1.5 ||',
  },

  // ---- What is wrong is found at the start.
  {
    name: "a typo in a moment waits for ever",
    file: READ_RULE,
    before: "if (!moments.includes(moment)) {",
    after: "if (moments.length === 0) {",
  },
  {
    name: "a typo in a word is ignored",
    file: READ_RULE,
    before: "if (!Object.hasOwn(WORDS, word)) {",
    after: 'if (word === "") {',
  },
  {
    name: "names that are numbers change the order",
    file: READ_RULE,
    before: "/^(?:0|[1-9]\\d*)$/",
    after: "/^(?:0)$/",
  },
  {
    name: "zero times is a rule",
    file: READ_NEED,
    before: "Number.isSafeInteger(amount) && amount > 0",
    after: "Number.isSafeInteger(amount)",
  },
  {
    name: "a time that is none",
    file: READ_SPAN,
    before: "(\\d+(?:\\.\\d+)?)([a-z]+)$/",
    after: "(\\d+(?:\\.\\d+)?)([a-z])/",
  },

  // ---- One at a time, and only at a good moment.
  {
    name: "an old answer counts",
    file: TACT,
    before: "if (this.#findOpen() !== open) {",
    after: 'if (this.#state === "ended") {',
  },
  {
    name: "two answers at once open two",
    file: TACT,
    before: "      this.#isFree() &&\n",
    after: "",
  },
  {
    name: "it is not looked at again before it is written",
    file: TACT,
    before: "if (!this.#isReady({ ...choice, saved, now })) {",
    after: "if (!this.#canShow(choice)) {",
  },
  {
    name: "a quiet that is said while it is written comes too late",
    file: TACT,
    before: "      this.#changes === changes &&\n",
    after: "",
  },
  {
    name: "something good while it is written takes it away",
    file: TACT,
    before: 'facts.some(({ type }) => type !== "moment")',
    after: "facts.length > 0",
  },
  {
    name: "a call that begins while it is written loses",
    file: TACT,
    before: "if (!canForget || !this.#canShow(choice)) {",
    after: "if (!canForget) {",
  },
  {
    name: "a button that is pressed while it is written loses its popup",
    file: TACT,
    before:
      "    if (this.#stage === mine) {\n      this.#stage = FREE;\n    }\n\n    // What cannot",
    after: "    this.#stage = FREE;\n\n    // What cannot",
  },
  {
    name: "a storage that breaks asks each day",
    file: TACT,
    before: "const canForget = rule.isUrgent ? isRead : isKept;",
    after: "const canForget = true;",
  },
  {
    name: "what is urgent comes although nobody knows what they said",
    file: TACT,
    before: "const canForget = rule.isUrgent ? isRead : isKept;",
    after: "const canForget = rule.isUrgent || isKept;",
  },
  {
    name: "what is urgent does not come when nothing can be written",
    file: TACT,
    before: "const canForget = rule.isUrgent ? isRead : isKept;",
    after: "const canForget = isKept;",
  },
  {
    name: "a storage that says yes and writes nothing is believed",
    file: MEMORY,
    before: "text === null ? found !== null : found === was",
    after: "text === null ? found !== null : false",
  },
  {
    name: "a removal that does nothing is believed",
    file: MEMORY,
    before: "text === null ? found !== null : found === was",
    after: "text === null ? false : found === was",
  },
  {
    name: "the mark of the first sign-in is not looked at",
    file: MEMORY,
    before: '      await this.#put(SIGNED_IN, "true");\n',
    after:
      '      await this.#call(() => this.#storage.setItem(SIGNED_IN, "true"));\n',
  },
  {
    name: "another tab that was faster is a broken storage",
    file: MEMORY,
    before: "text === null ? found !== null : found === was",
    after: "found !== text",
  },
  {
    name: "what was said before the start stays when it is deleted",
    file: TACT,
    before: "    this.#early = [];\n    this.#hushes.clear();",
    after: "    this.#hushes.clear();",
  },
  {
    name: "shown where nobody draws",
    file: TACT,
    before: "      this.#countSeen() > 0 &&\n      this.#findRest",
    after: "      this.#findRest",
  },
  {
    name: "shown where it is hidden",
    file: TACT,
    before: "      this.#countSeen() > 0 &&\n      this.#findRest",
    after: "      this.#listeners.size > 0 &&\n      this.#findRest",
  },
  {
    name: "a rating comes where nobody draws",
    file: TACT,
    before: "      this.#countSeen() > 0 &&\n      this.#findRest",
    after:
      "      (rule.run !== null || this.#countSeen() > 0) &&\n      this.#findRest",
  },
  {
    name: "whoever draws is gone, and it stays open",
    file: TACT,
    before: `        if (this.#listeners.size === 0) {
          this.#findOpen()?.answer("later");`,
    after: `        if (this.#listeners.size < 0) {
          this.#findOpen()?.answer("later");`,
  },
  {
    name: "whoever hides what is open closes it",
    file: TACT,
    before: "if (this.#listeners.size === 0) {\n          this.#findOpen",
    after: "if (this.#countSeen() === 0) {\n          this.#findOpen",
  },
  {
    name: "whoever cannot say whether it is hidden is seen",
    file: TACT,
    before:
      "      this.#report(error);\n\n      return false;\n    }\n  }\n\n  /** Looks when",
    after:
      "      this.#report(error);\n\n      return true;\n    }\n  }\n\n  /** Looks when",
  },
  {
    name: "one that is hidden is a crowd",
    file: TACT,
    before: "if (this.#countSeen() > 1 && !this.#isCrowdKnown) {",
    after: "if (this.#listeners.size > 1 && !this.#isCrowdKnown) {",
  },
  {
    name: "React comes back at once, and it is closed",
    file: TACT,
    before: `        if (this.#listeners.size === 0) {
          this.#findOpen()?.answer("later");`,
    after: `        if (this.#listeners.size >= 0) {
          this.#findOpen()?.answer("later");`,
  },
  {
    name: "no calm between two moments",
    file: TACT,
    before: "  #wait(latest: number) {\n    this.#stopPause();\n",
    after: "  #wait(latest: number) {\n",
  },
  {
    name: "a dialog that comes and goes during the pause does not count",
    file: TACT,
    before:
      "      this.#noise.add(noise);\n      this.#changes += 1;\n      this.#stopPause();\n",
    after: "      this.#noise.add(noise);\n      this.#changes += 1;\n",
  },
  {
    name: "no calm after a dialog",
    file: TACT,
    before: "        this.#noise.delete(noise);\n        this.#calm();\n",
    after: "        this.#noise.delete(noise);\n",
  },
  {
    name: "no calm after an answer",
    file: TACT,
    before: "        this.#stage = FREE;\n        this.#calm();\n",
    after: "        this.#stage = FREE;\n",
  },
  {
    name: "a good moment does not wait for the screen",
    file: TACT,
    before:
      "        if (this.#countSeen() === 0) {\n          this.#watch(latest);\n\n          return;\n        }\n\n        this.#pause = null;",
    after: "        this.#pause = null;",
  },
  {
    name: "whoever signs in after an error is asked at once",
    file: TACT,
    before: 'this.#remember({ type: "came" }, ...this.#listHushes());',
    after: 'this.#remember({ type: "came" });',
  },
  {
    name: "a short quiet ends a long one for whoever signs in",
    file: TACT,
    before: "if (until > (this.#hushes.get(why)?.until ?? 0)) {",
    after: "if (until > 0) {",
  },
  {
    name: "a quiet begins anew with each account",
    file: TACT,
    before: "Math.min(until - this.#clock.now(), span)",
    after: "Math.max(until - this.#clock.now(), span)",
  },
  {
    name: "a quiet lasts until a clock is right again",
    file: TACT,
    before: "Math.min(until - this.#clock.now(), span)",
    after: "until - this.#clock.now()",
  },
  {
    name: "a deleted account leaves its quiet behind",
    file: TACT,
    before: "    this.#hushes.clear();\n",
    after: "",
  },
  {
    name: "a hidden screen that is back is not noticed",
    file: TACT,
    before: "          this.#watch(latest);\n\n          return;",
    after: "          return;",
  },
  {
    name: "a hidden screen is looked at only once",
    file: TACT,
    before: "          this.#watch(latest);\n        } else {",
    after: "          this.#pause = null;\n        } else {",
  },
  {
    name: "a hidden screen is looked at for a minute too long",
    file: TACT,
    before: "if (this.#clock.now() >= latest) {",
    after: "if (this.#clock.now() >= latest + 60_000) {",
  },
  {
    name: "a popup comes without the calm when somebody is back",
    file: TACT,
    before: "        } else {\n          this.#wait(latest);",
    after:
      "        } else {\n          this.#pause = null;\n          this.#look(latest).catch(this.#report);",
  },
  {
    name: "a screen that comes late is not looked at",
    file: TACT,
    before: "    this.#listeners.add(one);\n    this.#calm();\n",
    after: "    this.#listeners.add(one);\n",
  },
  {
    name: "the end of a dialog is a good moment",
    file: TACT,
    before:
      "    if (this.#pause !== null) {\n      this.#wait(this.#pause.latest);\n    }\n",
    after: "    this.#wait(this.#pause?.latest ?? Infinity);\n",
  },
  {
    name: "a pause or a `when` that ends hours later opens something",
    file: TACT,
    before: "      this.#clock.now() <= latest &&\n",
    after: "",
  },
  {
    name: "each `when` may take its ten seconds",
    file: TACT,
    before: "const TOO_LATE = PATIENCE + 1_000;",
    after: "const TOO_LATE = PATIENCE * 3;",
  },
  {
    name: "one that hangs takes the time of all behind it",
    file: TACT,
    before: "const TOO_LATE = PATIENCE + 1_000;",
    after: "const TOO_LATE = PATIENCE - 1_000;",
  },
  {
    name: "a dialog that came and went while `when` was asked is forgotten",
    file: TACT,
    before: `      this.#noise.add(noise);
      this.#changes += 1;`,
    after: "      this.#noise.add(noise);",
  },
  {
    name: "an offer that is over by now still comes",
    file: TACT,
    before: "this.#app.readSubject(rule)?.id === subject.id",
    after: "subject.id !== null",
  },
  {
    name: "the end of one call ends all of them",
    file: TACT,
    before: "        this.#noise.delete(noise);",
    after: "        this.#noise.clear();",
  },
  {
    name: "the card of a store holds the place for ever",
    file: TACT,
    before: "return !isWithin(this.#stage.since, PATIENCE, this.#clock.now());",
    after: "return false;",
  },
  {
    name: "another account opens something on top of the card",
    file: TACT,
    before:
      '    if (this.#stage.status !== "running") {\n      this.#stage = FREE;\n    }\n',
    after: "    this.#stage = FREE;\n",
  },
  {
    name: "the card of a store takes the place of a button",
    file: TACT,
    before: `      if (this.#stage === mine) {
        this.#stage = FREE;
      }`,
    after: "      this.#stage = FREE;",
  },
  {
    name: "something else comes over the card of a store",
    file: TACT,
    before: `    this.#stage = mine;

    try {`,
    after: `
    try {`,
  },
  {
    name: "something else comes when the store is done, and its card is still there",
    file: TACT,
    before: `    this.#tell({ type: "shown", ask: name, by: "tact" });

    return true;`,
    after: `    this.#tell({ type: "shown", ask: name, by: "tact" });
    this.#stage = FREE;

    return true;`,
  },
  {
    name: "a card that broke holds the place",
    file: TACT,
    before:
      "      if (this.#stage === mine) {\n        this.#stage = FREE;\n      }\n\n      this.#broken",
    after: "      this.#broken",
  },
  {
    name: "a card that broke late takes the place of the next one",
    file: TACT,
    before:
      "      if (this.#stage === mine) {\n        this.#stage = FREE;\n      }\n\n      this.#broken",
    after: "      this.#stage = FREE;\n      this.#broken",
  },
  {
    name: "a card that broke is used up",
    file: TACT,
    before: "if (!(await this.#run(name, rule.run))) {",
    after: "if (!(await this.#run(name, rule.run)) && name === '') {",
  },
  {
    name: "a card that broke is tried at every good moment",
    file: TACT,
    before: "      this.#broken.set(name, this.#clock.now());\n",
    after: "",
  },
  {
    name: "a card that broke once never comes again",
    file: TACT,
    before: "since === undefined || !isWithin(since, REST, this.#clock.now())",
    after: "since === undefined",
  },
  {
    name: "a card that broke in 2030 is left alone until then",
    file: WITHIN,
    before: "now >= since && now < since + span",
    after: "now < since + span",
  },
  {
    name: "what broke for one account waits for the next one",
    file: TACT,
    before: `    this.#broken.clear();
`,
    after: "",
  },
  {
    name: "a run that is not there is found by whoever draws",
    file: READ_RULE,
    before: 'if ("run" in ask && run === undefined) {',
    after: 'if ("run" in ask && run === null) {',
  },

  // ---- A button, and the start.
  {
    name: "a button drops what was open",
    file: TACT,
    before: `    open?.answer("later");
`,
    after: "",
  },
  {
    name: "a button opens after the end",
    file: TACT,
    before: 'if (this.#state === "ended" || open?.name === name) {',
    after: "if (open?.name === name) {",
  },
  {
    name: "a button shows nothing to ask about",
    file: TACT,
    before: `          \`Tact: "\${name}" has nothing to ask about, and stays closed.\`,
        ),
      );

      return;`,
    after: `          \`Tact: "\${name}" has nothing to ask about, and stays closed.\`,
        ),
      );
      this.#open(name, { id: "", value: undefined }, "person");

      return;`,
  },
  {
    name: "a button is not written down",
    file: TACT,
    before: `      this.#remember({ type: "shown", ask: name, about: subject.id });`,
    after: "      this.#stopPause();",
  },
  {
    name: "a moment that nobody wrote down grows the storage",
    file: TACT,
    before: `      this.#report(new Error(\`Tact: there is no moment "\${name}".\`));

      return;`,
    after: `      this.#report(new Error(\`Tact: there is no moment "\${name}".\`));`,
  },
  {
    name: "moments before the start are lost",
    file: TACT,
    before: "      this.#early.push(run);",
    after: "      this.#early = [];",
  },
  {
    name: "what was said before the end comes back with the next start",
    file: TACT,
    before: `    this.#state = "ended";
    this.#early = [];`,
    after: `    this.#state = "idle";
    this.#early = [];`,
  },
  {
    name: "the start closes what a button opened before it",
    file: TACT,
    before: "    if (isNext) {\n      this.#close();\n    }\n",
    after: "    this.#close();\n",
  },
  {
    name: "somebody else gets the question",
    file: TACT,
    before: "    this.#changes += 1;\n    this.#stopPause();\n\n",
    after: "    this.#stopPause();\n\n",
  },
  {
    name: "somebody else sees what is open",
    file: TACT,
    before: "    if (isNext) {\n      this.#close();\n    }\n",
    after: "",
  },
  {
    name: "the day somebody came is not written",
    file: TACT,
    before: 'this.#remember({ type: "came" }, ...this.#listHushes());',
    after: "this.#remember(...this.#listHushes());",
  },
  {
    name: "a listener that breaks stops the others",
    file: TACT,
    before: "callOut(hear).catch(this.#report);",
    after: "hear();",
  },
  {
    name: "a listener that is a promise breaks without a word",
    file: TACT,
    before: "callOut(hear).catch(this.#report);",
    after:
      "try {\n        hear();\n      } catch (error) {\n        this.#report(error);\n      }",
  },
  {
    name: "two that draw are never told",
    file: TACT,
    before: "if (this.#countSeen() > 1 && !this.#isCrowdKnown) {",
    after: "if (this.#countSeen() > 2 && !this.#isCrowdKnown) {",
  },
  {
    name: "two that draw are told each time",
    file: TACT,
    before: "      this.#isCrowdKnown = true;\n",
    after: "",
  },
  {
    name: "whoever hears of it first hears of the answer before the question",
    file: TACT,
    before: `    this.#tell({ type: "shown", ask: name, by });
    this.#wake();`,
    after: `    this.#wake();
    this.#tell({ type: "shown", ask: name, by });`,
  },
  {
    name: "undefined is a yes",
    file: APP,
    before: "      return said === true;",
    after: "      return said !== false;",
  },
  {
    name: "a `when` that hangs is never told",
    file: APP,
    before: "if (said === LATE) {",
    after: "if (said === undefined) {",
  },
  {
    name: "a timer that nobody stops",
    file: LIMIT,
    before: "        stop();\n",
    after: "",
  },

  // ---- What is written down.
  {
    name: "a slow storage says when something happened",
    file: MEMORY,
    before: "now: trustTime(said, now)",
    after: "now",
  },
  {
    name: "the other tab is not read",
    file: MEMORY,
    before: "if (!isKnown) {",
    after: "if (account.text === undefined) {",
  },
  {
    name: "what could not be read is written over",
    file: MEMORY,
    before: "const isKept = canRead && (await this.#write(account));",
    after: "const isKept = (await this.#write(account)) && canRead;",
  },
  {
    name: "whoever signs in later takes over a guest",
    file: MEMORY,
    before: "const didSignIn = (await this.#find(SIGNED_IN)) !== null;",
    after: "const didSignIn = (await this.#find(SIGNED_IN)) === undefined;",
  },
  {
    name: "whoever signs in later takes over what the last guest just did",
    file: MEMORY,
    before: "if (guest !== undefined && this.#accounts.size === 1) {",
    after: "if (guest !== undefined) {",
  },
  {
    name: "a later guest is the first one again",
    file: MEMORY,
    before: "      isLater: key === GUEST && this.#accounts.size > 0,\n",
    after: "      isLater: false,\n",
  },
  {
    name: "only one who took something over is the first one",
    file: MEMORY,
    before: '      this.#handover.step = "leaves";\n',
    after: '      this.#handover.step = hasGuest ? "leaves" : "waits";\n',
  },
  {
    name: "the first one leaves the guest where it was",
    file: MEMORY,
    before: "      await this.#send(GUEST, null);\n      await this.#put(",
    after: "      await this.#put(",
  },
  {
    name: "a guest that could not go stays for ever",
    file: MEMORY,
    before: "    if (isTidy) {\n",
    after: "    if (isTidy || !isTidy) {\n",
  },
  {
    name: "the guest stays when a new account did nothing",
    file: MEMORY,
    before: "      await this.#tidy(account);\n\n      return true;\n",
    after: "      return true;\n",
  },
  {
    name: "a guest who is there again starts anew",
    file: MEMORY,
    before: "      later.read = guest.read;\n      later.text = guest.text;\n",
    after: "",
  },
  {
    name: "the grace of a later guest begins when somebody else signs in",
    file: MEMORY,
    before: "    if (hasGuest) {\n      const later",
    after: "    if (guest !== null) {\n      const later",
  },
  {
    name: "a later guest looks into the book of the first",
    file: MEMORY,
    before:
      "    if (this.#isTaken(account)) {\n      account.text = null;\n\n      return;\n    }\n",
    after: "",
  },
  {
    name: "a later guest is removed with the first",
    file: MEMORY,
    before:
      "    if (this.#isTaken(account)) {\n      return false;\n    }\n\n    if (\n      text !==",
    after: "    if (\n      text !==",
  },
  {
    name: "a later guest deletes what belongs to the first account",
    file: MEMORY,
    before: "      if (account.isLater && this.#handover !== null) {",
    after: "      if (this.#handover === undefined) {",
  },
  {
    name: "a guest who was deleted comes back with what could not be read",
    file: MEMORY,
    before: "        this.#handover.isLaterForgotten = true;\n",
    after: "        this.#handover.isLaterForgotten = false;\n",
  },
  {
    name: "the same text on its way twice is forgotten twice",
    file: MEMORY,
    before: "others.splice(others.lastIndexOf(text), 1);",
    after: "others.splice(0);",
  },
  {
    name: "a guest that could not be taken over is lost",
    file: MEMORY,
    before: "    const didSignIn = (await this.#find(SIGNED_IN)) !== null;\n",
    after:
      '    this.#handover.step = "waits";\n\n    const didSignIn = (await this.#find(SIGNED_IN)) !== null;\n',
  },
  {
    name: "nobody decides who the first one is until they do something",
    file: MEMORY,
    before: '    await this.#try("read", () => this.#takeOver());\n',
    after: "",
  },
  {
    name: "the first one gets nothing",
    file: MEMORY,
    before: "        account.read = guest.read;\n",
    after: "",
  },
  {
    name: "a guest who never came is somebody new once more",
    file: MEMORY,
    before: "} else if (hasGuest) {",
    after: "} else {",
  },
  {
    name: "the guest writes over an account that was there",
    file: MEMORY,
    before: "if (account.text !== null) {\n        guest.isForgotten",
    after: "if (guest.text === account.text) {\n        guest.isForgotten",
  },
  {
    name: "what the guest did last is lost",
    file: MEMORY,
    before: "    heir.unsaved = [...guest.unsaved, ...heir.unsaved];\n",
    after: "",
  },
  {
    name: "what was chosen for the guest is not taken back from the account",
    file: MEMORY,
    before: "const follow = (account: Account) => account.heir ?? account;",
    after: "const follow = (account: Account) => account;",
  },
  {
    name: "somebody signs in before the guest is done",
    file: MEMORY,
    before: '        step: "waits",\n',
    after: '        step: "reads",\n',
  },
  {
    name: "what could not be written is forgotten",
    file: MEMORY,
    before:
      '!(await this.#try("write", () =>\n        this.#send(account.key, text, account.text),\n      ))\n    ) {\n',
    after:
      '!(await this.#try("write", () =>\n        this.#send(account.key, text, account.text),\n      ))\n    ) {\n      account.unsaved = [];\n\n',
  },
  {
    name: "what could not be written is not tried again",
    file: MEMORY,
    before:
      "  async flush() {\n    this.#queue(() => this.#saveAll()).catch(this.#report);\n",
    after: "  async flush() {\n",
  },
  {
    name: "what waits for others is not written with the next thing",
    file: MEMORY,
    before: "      if (isKept && all.some((one) => this.#isUnsaved(one))) {",
    after: "      if (isKept && all.every((one) => one === null)) {",
  },
  {
    name: "whoever leaves takes along what could not be written",
    file: MEMORY,
    before: "    if (known !== undefined) {\n      return known;\n    }\n",
    after: "",
  },
  {
    name: "a storage that never answers is asked by everybody in the line",
    file: MEMORY,
    before: "    this.#stuck += 1;\n",
    after: "",
  },
  {
    name: "a storage that hung once is never asked again",
    file: MEMORY,
    before: "        this.#stuck -= 1;\n",
    after: "",
  },
  {
    name: "whoever comes later waits for nothing, too",
    file: MEMORY,
    before: "    this.#line\n      .then(() => {\n        this.#stuck -= 1;",
    after:
      "    withLimit(new Promise(() => {}), this.#clock)\n      .then(() => {\n        this.#stuck -= 1;",
  },
  {
    name: "what is new does not go over what arrives late",
    file: MEMORY,
    before:
      "      this.#queue(() => this.#saveAll()).catch(this.#report);\n    };\n",
    after: "    };\n",
  },
  {
    name: "a storage that never answers holds up everything",
    file: MEMORY,
    before: "const said = await withLimit(answer, this.#clock);",
    after: "const said: Out | typeof LATE = await answer;",
  },
  {
    name: "a storage that breaks is told each time",
    file: MEMORY,
    before: "this.#broken.add(what);",
    after: "",
  },
  {
    name: "a storage that breaks again is not told",
    file: MEMORY,
    before: "      this.#broken.delete(what);\n",
    after: "",
  },
  {
    name: "what was written although the storage said no counts twice",
    file: MEMORY,
    before:
      "text === account.text || sent.includes(text) || sent.includes(null)",
    after: "text === account.text || sent.includes(null)",
  },
  {
    name: "what could not be removed is news for whoever comes next",
    file: MEMORY,
    before:
      "text === account.text || sent.includes(text) || sent.includes(null)",
    after: "text === account.text || sent.includes(text)",
  },
  {
    name: "what is still on its way is not known any more",
    file: MEMORY,
    before: "    if (isAlone) {\n      this.#sent.delete(key);\n    }\n",
    after: "    this.#sent.delete(key);\n",
  },
  {
    name: "a storage that broke once hides what another tab writes",
    file: MEMORY,
    before: "    if (isAlone) {\n      this.#sent.delete(key);\n    }\n",
    after: "",
  },
  {
    name: "a deleted account that could not be removed comes back",
    file: MEMORY,
    before:
      "      next.read = createSaved(this.#clock.now());\n      next.text = null;\n",
    after: "      next.text = account.text;\n      next.read = account.read;\n",
  },
  {
    name: "a deleted account leaves the guest there",
    file: MEMORY,
    before: "return this.#isHeir(account) || this.#listSent",
    after: "return this.#listSent",
  },
  {
    name: "a deleted account leaves the guest there while nothing can be read",
    file: MEMORY,
    before: "      next.text = null;\n\n      await this.#tidy(account);\n",
    after: "      next.text = null;\n",
  },
  {
    name: "a deleted account leaves the guest there while nothing can be written",
    file: MEMORY,
    before:
      "      if (account.isForgotten) {\n        await this.#tidy(account);\n      }\n",
    after: "",
  },
  {
    name: "the guest goes before the first account is written, and a kill between them loses both",
    file: MEMORY,
    before:
      "      if (account.isForgotten) {\n        await this.#tidy(account);\n      }\n",
    after: "      await this.#tidy(account);\n",
  },
  {
    name: "a deleted account reads the record of whoever comes next",
    file: MEMORY,
    before: "    if (account.isForgotten) {\n      return;\n    }\n",
    after: "",
  },
  {
    name: "a guest who arrives late is there again",
    file: MEMORY,
    before: "      this.#listSent(GUEST).length > 0\n",
    after: "      this.#listSent(GUEST).length < 0\n",
  },
  {
    name: "what a late removal took with it is not written again",
    file: MEMORY,
    before:
      "    (account.text ?? null) !== null ||\n    toText(account) !== JSON.stringify(nothing)\n",
    after: "    (account.text ?? null) !== null\n",
  },
  {
    name: "whoever only looks writes something",
    file: MEMORY,
    before: "    if (!didCome(account)) {\n",
    after: "    if (account.isForgotten) {\n",
  },
  {
    name: "what a late removal took from a guest waits for the next good moment",
    file: MEMORY,
    before: "(didCome(account) && account.text !== toText(account))",
    after:
      '(didCome(account) &&\n        account.text !== toText(account) &&\n        account.unsaved.length + (account.text ?? "").length > 0)',
  },
  {
    name: "a guest who could not be removed is there again after a sign-in",
    file: MEMORY,
    before: "(didCome(account) && account.text !== toText(account))",
    after:
      "(\n      account.unsaved.length > 0 ||\n      (account.text === null && didCome(account))\n    )",
  },
  {
    name: "a phone that slept has no time to answer",
    file: LIMIT,
    before: "if (clock.now() > due + PATIENCE) {",
    after: "if (clock.now() < due) {",
  },
  {
    name: "what is written is written again over another tab",
    file: MEMORY,
    before: "    account.read = recall(account);\n    account.unsaved = [];",
    after:
      "    account.read = recall(account);\n    account.unsaved = account.unsaved.slice(-1);",
  },
  {
    name: "a deleted account comes back",
    file: MEMORY,
    before: "      account.isForgotten = true;\n",
    after: "",
  },
  {
    name: "a showing that was never written is taken back twice",
    file: MEMORY,
    before: "if (!wasWritten || whose.isForgotten) {",
    after: "if (whose.isForgotten) {",
  },
  {
    name: "what is taken back from a guest who is gone is taken from somebody else",
    file: MEMORY,
    before: "if (!wasWritten || whose.isForgotten) {",
    after: "if (!wasWritten) {",
  },
  {
    name: "whoever tidies up is a guest from then on",
    file: MEMORY,
    before: "      const isAlone = this.#late === 0;\n\n      const isRemoved",
    after:
      "      this.open();\n\n      const isAlone = this.#late === 0;\n\n      const isRemoved",
  },
  {
    name: "nobody remembers that the first guest was removed",
    file: MEMORY,
    before: "      this.#isGuestGone = true;\n",
    after: "",
  },
  {
    name: "what is still on its way is forgotten as soon as something else was written",
    file: MEMORY,
    before: "const others = [...this.#listSent(key)];",
    after: "const others: (string | null)[] = [];",
  },
  {
    name: "what arrived since the last look is news from another tab",
    file: MEMORY,
    before: "const others = [...this.#listSent(key)];",
    after: "const others = this.#late === 0 ? [] : [...this.#listSent(key)];",
  },
  {
    name: "one thing that breaks stops all behind it",
    file: MEMORY,
    before: "this.#line = next.then(goOn, goOn);",
    after: "this.#line = next;",
  },

  // ---- The kit for tests.
  {
    name: "attack does not see a crowd",
    file: ATTACK,
    before: "if (busiest > week) {",
    after: "if (busiest > week + 100) {",
  },
  {
    name: "attack does not see three in three seconds",
    file: ATTACK,
    before: "if (crowded > most) {",
    after: "if (crowded > most + 100) {",
  },
  {
    name: "attack complains about what is urgent and comes on the same day",
    file: ATTACK,
    before: "seen.filter(({ ask }) => asks[ask]?.isUrgent !== true)",
    after: "seen",
  },
  {
    name: "the Tact of a test draws beside the component of the app",
    file: `${CORE}/testing/createTestTact.ts`,
    before: "      leave();\n\n",
    after: "",
  },
  {
    name: "whoever is signed in is a guest when a test opens the app again",
    file: `${CORE}/testing/createTestTact.ts`,
    before: "    await begin(who);",
    after: "    await begin();",
  },
  {
    name: "an answer of a test gets the same day each time",
    file: `${CORE}/testing/createTestTact.ts`,
    before: "return () => answer(day());",
    after: "return () => answer(1);",
  },
  {
    name: "attack wants a longer every where there is none",
    file: `${CORE}/testing/attack.ts`,
    before: "if (every === undefined) {",
    after: 'if (every === "0s") {',
  },
  {
    name: "a name that every object has is an answer of the test",
    file: `${CORE}/testing/createTestTact.ts`,
    before: "bindDay(findOwn(when, name), day)",
    after: "bindDay(when[name], day)",
  },
  {
    name: "a rating is one of those that a component draws",
    file: `${CORE}/testing/createTestTact.ts`,
    before: "      if (run !== undefined) {\n        return [];",
    after: "      if (run === null) {\n        return [];",
  },
  {
    name: "attack does not know the iPhone",
    file: ATTACK,
    before: "ask.run !== undefined && often > RATINGS",
    after: "ask.run !== undefined && often > RATINGS + 100",
  },
  {
    name: "a pause that is too long for a timer is none",
    file: READ_PAUSE,
    before: "const LONGEST = 2 ** 31 - 1;",
    after: "const LONGEST = 2 ** 31;",
  },
  {
    name: "attack does not know how often you release",
    file: ATTACK,
    before: "news: readSpan(releases).length / DAY,",
    after: "news: readSpan(releases).length,",
  },
  {
    name: "attack advises what does not help against something new",
    file: ATTACK,
    before: "ask.about !== undefined && news !== null",
    after: "ask.about !== undefined && news === null",
  },
  {
    name: "attack does not see what never comes",
    file: ATTACK,
    before: "if (often === 0 && isPatient",
    after: "if (often < 0 && isPatient",
  },
  {
    name: "the worst does not speak",
    file: ATTACK,
    before: "if (one.count > (worst.get(one.kind)?.count ?? 0)) {",
    after: "if (!worst.has(one.kind)) {",
  },
  {
    name: "a test runs the real thing",
    file: ANSWERS,
    before: "...(ask.run && { run })",
    after: "...(ask.run && { run: ask.run })",
  },
  {
    name: "a storage that forgets is fine",
    file: ATTACK_STORAGE,
    before: "await expect(open(), key, {",
    after: "await expect({ ...open(), getItem: () => key }, key, {",
  },
  {
    name: "a long text is not tried",
    file: ATTACK_STORAGE,
    before: 'for (const text of ["{}", TEXT, LONG]) {',
    after: 'for (const text of ["{}", TEXT]) {',
  },
  {
    name: "the storage is not cleaned up",
    file: ATTACK_STORAGE,
    before:
      'await attempt(`removeItem("${key}")`, () => storage.removeItem(key));',
    after: 'await attempt(`removeItem("${key}")`, () => {});',
  },
  {
    name: "the diary forgets the first day",
    file: MODEL,
    before: "diary.slice(0, 1).some(isWithin(grace))",
    after: "diary.slice(0, 0).some(isWithin(grace))",
  },
  {
    name: "a crowd is never in a call",
    file: DIARY,
    before: "      !this.#isCalling &&\n",
    after: "",
  },
  {
    name: "two at once are fine",
    file: DIARY,
    before: "      this.#open === null &&\n",
    after: "",
  },
  {
    name: "a card of the system is never gone",
    file: DIARY,
    before: "if (this.#scene.isDrawn(name)) {",
    after: "if (name !== null) {",
  },
  {
    name: "a crowd is another one each time",
    file: CHANCE,
    before: "let state = (Math.abs",
    after: "let state = performance.now() + (Math.abs",
  },
  {
    name: "the crowd leaves its accounts behind",
    file: LIFE,
    before: "  await tact.forget();\n",
    after: "",
  },
  {
    name: "everything is always urgent",
    file: STRESS,
    before: "(isUrgent === true ? URGENT : 1)",
    after: "1",
  },
  {
    name: "a crowd has habits of its own",
    file: STRESS,
    before: "findOwn(habits, name) ?? 3 * chance.next() * chance.next()",
    after: "3 * chance.next() * chance.next()",
  },

  // ---- React.
  {
    name: "quiet for ever",
    file: `${HOOKS}/useQuiet.ts`,
    before: "    return quiet(why);",
    after: "    quiet(why);",
  },
  {
    name: "quiet without a reason",
    file: `${HOOKS}/useQuiet.ts`,
    before: `    if (why === null) {
      return;
    }

    return quiet(why);`,
    after: '    return quiet(why ?? "nothing");',
  },
  {
    name: "a reason that comes later is not heard",
    file: `${HOOKS}/useQuiet.ts`,
    before: "[quiet, why]",
    after: "[quiet]",
  },
  {
    name: "a page from a server does not match",
    file: USE_ASK,
    before: "useSyncExternalStore(listen, now, getServerAsk)",
    after: "useSyncExternalStore(listen, now, now)",
  },
  {
    name: "a popup comes while its screen is hidden",
    file: USE_ASK,
    before: "isHidden.current || isInBackground()",
    after: "isInBackground()",
  },
  {
    name: "a popup comes in a tab that nobody looks at",
    file: USE_ASK,
    before: "isHidden.current || isInBackground()",
    after: "isHidden.current",
  },
  {
    name: "a popup comes on a phone that is locked",
    file: IS_IN_BACKGROUND,
    before: '  "background",\n',
    after: "",
  },
  {
    name: "a popup comes under a dialog of the phone",
    file: IS_IN_BACKGROUND,
    before: '  "inactive",\n',
    after: "",
  },
  {
    name: "a state that nobody knows yet counts as away",
    file: IS_IN_BACKGROUND,
    before: '?? "active"',
    after: '?? "background"',
  },
  {
    name: "a screen that comes back stays hidden",
    file: USE_ASK,
    before: "    isHidden.current = false;\n\n",
    after: "",
  },
  {
    name: "an open popup is a new object each time",
    file: USE_ASK,
    before: "useSyncExternalStore(listen, now, getServerAsk)",
    after:
      "useSyncExternalStore(listen, () => { const open = now(); return open && { ...open }; }, getServerAsk)",
  },
  {
    name: "without a provider nothing is said",
    file: `${HOOKS}/useTact.ts`,
    before: "if (tact === undefined) {",
    after: 'if (tact === undefined && "tact" in globalThis) {',
  },
];
