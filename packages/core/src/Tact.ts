import { App } from "src/internal/App";
import { callOut } from "src/internal/callOut";
import { createClock } from "src/internal/createClock";
import { isWithin } from "src/internal/isWithin";
import { Memory } from "src/internal/Memory";
import { PATIENCE } from "src/internal/patience";
import { createSaved } from "src/rules/createSaved";
import { EARLIEST } from "src/rules/earliest";
import { judge } from "src/rules/judge";
import { readPause } from "src/rules/readPause";
import { readRule } from "src/rules/readRule";
import { readSpan } from "src/rules/readSpan";
import type { Answer } from "src/types/Answer";
import type { Ask } from "src/types/Ask";
import type { Asks } from "src/types/Asks";
import type { Clock } from "src/types/Clock";
import type { Current } from "src/types/Current";
import type { Drawn } from "src/types/Drawn";
import type { Duration } from "src/types/Duration";
import type { Account } from "src/types/internal/Account";
import type { Fact } from "src/types/internal/Fact";
import type { Open } from "src/types/internal/Open";
import type { Pace } from "src/types/internal/Pace";
import type { Rule } from "src/types/internal/Rule";
import type { Saved } from "src/types/internal/Saved";
import type { Shown } from "src/types/internal/Shown";
import type { Stage } from "src/types/internal/Stage";
import type { Subject } from "src/types/internal/Subject";
import type { Options } from "src/types/Options";
import type { TactEvent } from "src/types/TactEvent";
import type { Verdict } from "src/types/Verdict";

/**
 * A popup belongs to its good moment, and comes so late after the pause at
 * most. By then somebody does something else, or the phone slept. One `when`
 * that hangs may take ten seconds, and the next one may still answer.
 */
const TOO_LATE = PATIENCE + 1_000;

/** So often it looks whether a hidden screen is back. */
const LOOK_AGAIN = 1_000;

/** What broke may break again, and every good moment would try. */
const REST = 3_600_000;

const FREE: Stage = { status: "free" };

/** Whoever draws, and whether anybody can see it now. */
type Listener = { hear: () => void; isHidden: () => boolean };
type Visibility = { isHidden?: () => boolean };

/** The calm after a good moment, and until when it may take. */
type Pause = { stop: () => void; latest: number };

const isNever = () => false;

type Choice = {
  rule: Rule;
  subject: Subject;
  account: Account;
  /** What `#changes` was when the look began. */
  changes: number;
  /** After this it is too late. */
  latest: number;
};
type Candidate = Choice & { saved: Saved; now: number };

/**
 * Decides which popup may interrupt somebody now, or none. It draws nothing
 * itself. After it was made it never throws, and problems go to `onError`.
 *
 * @example
 * ```ts
 * const tact = new Tact({
 *   moments: ["opened", "saved"],
 *   asks: {
 *     premium: {
 *       after: { saved: 5 },
 *       when: () => !hasPremium(),
 *       every: "14d",
 *       times: 3,
 *     },
 *   },
 *   storage: localStorage,
 * });
 *
 * await tact.start();
 * tact.moment("saved");
 * ```
 */
export class Tact<
  const Moment extends string = string,
  const All extends Asks<NoInfer<Moment>> = Asks<Moment>,
> {
  #options: Options<Moment, All>;
  #rules: Rule[];
  #pace: Pace;
  #clock: Clock;
  #app: App;
  #memory: Memory;
  #account: Account;
  #state: "idle" | "started" | "ended" = "idle";
  /** What was said before the start. */
  #early: (() => void)[] = [];
  #stage: Stage = FREE;
  #listeners = new Set<Listener>();
  #noise = new Set<{ why: string }>();
  /** What was said with a time since the app was opened. It is about the person, and not about their account. */
  #hushes = new Map<string, { span: number; until: number }>();
  /** A good moment was a moment ago. */
  #pause: Pause | null = null;
  #isCrowdKnown = false;
  /** So often something happened that forbids what is on its way. */
  #changes = 0;
  /** What broke instead of coming, and since when. */
  #broken = new Map<string, number>();

  constructor(options: Options<Moment, All>) {
    const { moments, asks, gap = "3d", grace = "1d", pause = "1s" } = options;

    this.#options = options;
    this.#clock = options.clock ?? createClock();
    this.#pace = {
      gap: readSpan(gap),
      grace: readSpan(grace),
      pause: readPause(pause),
    };
    this.#rules = Object.entries<Ask<Moment>>(asks).map(([name, ask]) =>
      readRule(name, ask, moments),
    );
    this.#app = new App({ clock: this.#clock, report: this.#report });
    this.#memory = new Memory({
      storage: options.storage,
      clock: this.#clock,
      report: this.#report,
    });
    this.#account = this.#memory.open();

    // So that `const { show } = tact` works, and `onPress={end}` too.
    this.start = this.start.bind(this);
    this.dispose = this.dispose.bind(this);
    this.flush = this.flush.bind(this);
    this.forget = this.forget.bind(this);
    this.moment = this.moment.bind(this);
    this.quiet = this.quiet.bind(this);
    this.show = this.show.bind(this);
    this.answer = this.answer.bind(this);
    this.now = this.now.bind(this);
    this.subscribe = this.subscribe.bind(this);
    this.explain = this.explain.bind(this);
  }

  /** What this one was made of. */
  get options() {
    return this.#options;
  }

  /**
   * Begins, or goes on with another account. `who` is the id of whoever is
   * signed in. The first one takes over what happened before. Never throws.
   */
  start(who?: string) {
    const isNext = this.#state === "started";

    if (isNext && this.#memory.isFor(this.#account, who)) {
      return this.flush();
    }

    this.#account = this.#memory.open(who);
    this.#state = "started";

    // What a button opened before the start stays, and counts for whoever starts.
    if (isNext) {
      this.#close();
    }

    this.#broken.clear();

    // Written at once, so that `since` is the day somebody came, and not the day of the first good moment.
    this.#remember({ type: "came" }, ...this.#listHushes());

    const early = this.#early;

    this.#early = [];

    for (const run of early) {
      this.#soon(run);
    }

    return this.flush();
  }

  /** The end. What is open is closed, and everything is written. */
  dispose() {
    this.#state = "ended";
    this.#early = [];
    this.#close();

    return this.flush();
  }

  /** Everything is written. */
  flush() {
    return this.#memory.flush();
  }

  /** For a deleted account. */
  forget() {
    this.#early = [];
    this.#hushes.clear();
    this.#account = this.#memory.forget(this.#account);
    this.#close();

    return this.flush();
  }

  /** Something good happened. After a short pause, somebody may be asked. */
  moment(name: Moment) {
    if (!this.#options.moments.includes(name)) {
      this.#report(new Error(`Tact: there is no moment "${name}".`));

      return;
    }

    this.#soon(() => {
      this.#remember({ type: "moment", moment: name });
      this.#wait(this.#clock.now() + this.#pace.pause.length + TOO_LATE);
    });
  }

  /** Not now, until the function that comes back is called. */
  quiet(why: string): () => void;
  /** Not now, for so long, also when the app was closed in between. */
  quiet(why: string, span: Duration): void;
  quiet(why: string, span?: Duration): (() => void) | undefined {
    if (span === undefined) {
      const noise = { why };

      this.#noise.add(noise);
      this.#changes += 1;
      this.#stopPause();

      return () => {
        this.#noise.delete(noise);
        this.#calm();
      };
    }

    try {
      const { length } = readSpan(span);
      const until = this.#clock.now() + length;

      // A short one does not end a long one.
      if (until > (this.#hushes.get(why)?.until ?? 0)) {
        this.#hushes.set(why, { span: length, until });
      }

      this.#soon(() => {
        this.#remember({ type: "hushed", why, span: length });
      });
    } catch (error) {
      this.#report(error);
    }

    return undefined;
  }

  /** Somebody pressed a button. No rule holds it back, and it counts as shown. */
  show(name: Drawn<All>): void;
  show(name: string) {
    const open = this.#findOpen();

    if (this.#state === "ended" || open?.name === name) {
      return;
    }

    const rule = this.#findRule(name);

    if (rule === undefined) {
      return;
    }

    if (rule.run !== null) {
      this.#report(
        new Error(`Tact: "${name}" is shown by the system, and by no button.`),
      );

      return;
    }

    if (this.#listeners.size === 0) {
      this.#report(
        new Error(
          `Tact: nobody draws "${name}". Mount the component with useAsk.`,
        ),
      );

      return;
    }

    const subject = this.#app.readSubject(rule);

    if (subject === null) {
      this.#report(
        new Error(
          `Tact: "${name}" has nothing to ask about, and stays closed.`,
        ),
      );

      return;
    }

    open?.answer("later");

    // Whoever heard of the answer may have opened something else.
    if (this.#findOpen() !== null) {
      return;
    }

    this.#soon(() => {
      this.#remember({ type: "shown", ask: name, about: subject.id });
    });
    this.#open(name, subject, "person");
  }

  /** Somebody was asked somewhere else, on a screen of the first start. */
  answer(name: keyof All & string, said: Answer) {
    const rule = this.#findRule(name);

    if (rule === undefined) {
      return;
    }

    const open = this.#findOpen();

    if (open?.name === name) {
      open.answer(said);

      return;
    }

    const subject = this.#app.readSubject(rule);

    if (subject === null) {
      this.#report(
        new Error(
          `Tact: "${name}" has nothing to ask about, so nobody can answer it.`,
        ),
      );

      return;
    }

    const about = subject.id;

    this.#soon(() => {
      this.#remember(
        { type: "shown", ask: name, about },
        { type: "answered", ask: name, about, answer: said },
      );
      this.#tell({ type: "answered", ask: name, answer: said });
    });
  }

  /** What is open now. */
  now(): Current<All> | null;
  now() {
    return this.#findOpen();
  }

  /**
   * For whoever draws it. Without a listener nothing is shown, because nobody
   * would see it. While `isHidden` says yes nothing comes by itself, and what
   * is open waits.
   */
  subscribe(listener: () => void, { isHidden }: Visibility = {}) {
    const one: Listener = { hear: listener, isHidden: isHidden ?? isNever };

    this.#listeners.add(one);
    this.#calm();

    return () => {
      this.#listeners.delete(one);

      // React may leave and come back at once. Whoever is really gone has not answered.
      this.#clock.after(0, () => {
        if (this.#listeners.size === 0) {
          this.#findOpen()?.answer("later");
        }
      });
    };
  }

  /** Why each one is shown, or not. For a test, and for a panel in development. */
  explain(): Promise<{ [Name in keyof All]: Verdict }>;
  async explain(): Promise<{ [name: string]: Verdict }> {
    const saved = await this.#readSaved();

    return Object.fromEntries(
      await Promise.all(
        this.#rules.map(async (rule): Promise<[string, Verdict]> => [
          rule.name,
          await this.#explainOne(rule, saved),
        ]),
      ),
    );
  }

  /** Before the start it waits, and after the end nothing happens. */
  #soon(run: () => void) {
    if (this.#state === "idle") {
      this.#early.push(run);
    }

    if (this.#state !== "started") {
      return;
    }

    try {
      run();
    } catch (error) {
      this.#report(error);
    }
  }

  #remember(...facts: Fact[]) {
    // An answer or a quiet waits behind what is being written, and has to count at once.
    if (facts.some(({ type }) => type !== "moment")) {
      this.#changes += 1;
    }

    this.#memory
      .change(this.#account, () => ({ facts, out: null }))
      .catch(this.#report);
  }

  #report = (error: unknown) => {
    // A reporter that breaks must not break the app.
    callOut(() => this.#options.onError?.(error)).catch(() => {});
  };

  #tell(event: TactEvent<keyof All & string>) {
    callOut(() => this.#options.onEvent?.(event)).catch(this.#report);
  }

  #wake() {
    for (const { hear } of [...this.#listeners]) {
      callOut(hear).catch(this.#report);
    }
  }

  /** How many are on the screen, and not hidden while something loads. */
  #countSeen() {
    return Array.from(this.#listeners).filter((one) => this.#isSeen(one))
      .length;
  }

  /** Whoever cannot say it is hidden, or a popup could be used up unseen. */
  #isSeen({ isHidden }: Listener) {
    try {
      return !isHidden();
    } catch (error) {
      this.#report(error);

      return false;
    }
  }

  /** Looks when it was calm for a moment. */
  #wait(latest: number) {
    this.#stopPause();
    this.#pause = {
      latest,
      stop: this.#clock.after(this.#pace.pause.length, () => {
        // The screen that draws may still be on its way, as when the app starts.
        if (this.#countSeen() === 0) {
          this.#watch(latest);

          return;
        }

        this.#pause = null;
        this.#look(latest).catch(this.#report);
      }),
    };
  }

  /** Nobody says when a hidden screen is back, so this looks until the good moment is over. */
  #watch(latest: number) {
    if (this.#clock.now() >= latest) {
      this.#pause = null;

      return;
    }

    this.#pause = {
      latest,
      stop: this.#clock.after(LOOK_AGAIN, () => {
        if (this.#countSeen() === 0) {
          this.#watch(latest);
        } else {
          this.#wait(latest);
        }
      }),
    };
  }

  /** Something closed just after the good moment, or whoever draws came only now. The calm begins anew. */
  #calm() {
    if (this.#pause !== null) {
      this.#wait(this.#pause.latest);
    }
  }

  #stopPause() {
    this.#pause?.stop();
    this.#pause = null;
  }

  #close() {
    const open = this.#findOpen();

    this.#changes += 1;
    this.#stopPause();

    // Nobody can close the card of a store.
    if (this.#stage.status !== "running") {
      this.#stage = FREE;
    }

    if (open !== null) {
      this.#wake();
    }
  }

  /** A store is done at once, and its card is still there. Nobody hears when that closes. */
  #isFree() {
    if (this.#stage.status !== "running") {
      return this.#stage.status === "free";
    }

    return !isWithin(this.#stage.since, PATIENCE, this.#clock.now());
  }

  #findOpen() {
    if (this.#stage.status !== "open") {
      return null;
    }

    return this.#stage.open;
  }

  #findRule(name: string) {
    const rule = this.#rules.find((one) => one.name === name);

    if (rule === undefined) {
      this.#report(new Error(`Tact: there is no ask "${name}".`));
    }

    return rule;
  }

  /** Until when it is left alone, because it broke. */
  #findRest({ name }: Rule) {
    const since = this.#broken.get(name);

    if (since === undefined || !isWithin(since, REST, this.#clock.now())) {
      return null;
    }

    return since + REST;
  }

  #canShow({ rule, subject, changes, latest }: Choice) {
    return (
      this.#changes === changes &&
      this.#isFree() &&
      this.#countSeen() > 0 &&
      this.#findRest(rule) === null &&
      this.#clock.now() <= latest &&
      // An offer may be over by now.
      this.#app.readSubject(rule)?.id === subject.id
    );
  }

  #isReady({ saved, now, ...choice }: Candidate) {
    const { rule, subject } = choice;

    const { status } = judge({
      rule,
      saved,
      now,
      about: subject.id,
      isSensible: true,
      pace: this.#pace,
      noise: this.#listNoise(),
    });

    return status === "ready" && this.#canShow(choice);
  }

  #listNoise() {
    const noise = new Set(Array.from(this.#noise, ({ why }) => why));

    if (this.#clock.now() < EARLIEST) {
      noise.add("the clock of the phone is wrong");
    }

    return [...noise];
  }

  /** Whoever just saw an error is in no mood, also when they sign in then. */
  #listHushes(): Fact[] {
    return Array.from(this.#hushes, ([why, { span, until }]) => ({
      type: "hushed",
      why,
      // Less than nothing is one that is over, and holds nobody back.
      span: Math.min(until - this.#clock.now(), span),
    }));
  }

  async #readSaved() {
    if (this.#state !== "started") {
      return createSaved(this.#clock.now());
    }

    const { out } = await this.#memory.change(this.#account, (saved) => ({
      facts: [],
      out: saved,
    }));

    return out;
  }

  async #explainOne(rule: Rule, saved: Saved): Promise<Verdict> {
    if (this.#findOpen()?.name === rule.name) {
      return { status: "shown" };
    }

    if (this.#state !== "started") {
      return {
        status: "waits",
        rule: "start",
        why: "start was not called",
        until: null,
      };
    }

    const verdict = judge({
      rule,
      saved,
      about: this.#app.readSubject(rule)?.id ?? null,
      isSensible: await this.#app.isSensible(rule),
      now: this.#clock.now(),
      pace: this.#pace,
      noise: this.#listNoise(),
    });

    if (verdict.status !== "ready") {
      return verdict;
    }

    const rest = this.#findRest(rule);

    if (rest !== null) {
      return {
        status: "waits",
        rule: "every",
        why: "it broke less than 1h ago",
        until: new Date(rest),
      };
    }

    if (this.#countSeen() === 0) {
      return {
        status: "waits",
        rule: "subscribe",
        why: "nobody draws it",
        until: null,
      };
    }

    return verdict;
  }

  /** Asks one after the other, in the order in which they were written. */
  async #look(latest: number) {
    const account = this.#account;
    const changes = this.#changes;
    const saved = await this.#readSaved();

    for (const rule of this.#rules) {
      const subject = this.#app.readSubject(rule);

      if (subject === null) {
        continue;
      }

      const choice: Choice = { rule, subject, account, changes, latest };

      if (!this.#isReady({ ...choice, saved, now: this.#clock.now() })) {
        continue;
      }

      // `when` may be slow or cost something, so it is asked last.
      let isSensible = this.#app.isSensible(rule);

      if (typeof isSensible !== "boolean") {
        isSensible = await isSensible;
      }

      if (!isSensible) {
        continue;
      }

      await this.#showOnce(choice);

      return;
    }
  }

  async #showOnce(choice: Choice) {
    const { rule, subject, account } = choice;
    const { name } = rule;
    const mine: Stage = { status: "coming" };

    const shown: Shown = { type: "shown", ask: name, about: subject.id };

    // Written before it is shown: whoever closes the app instead of answering was asked too. And judged again, because a call may have begun, or another tab may have asked.
    const {
      out: before,
      isKept,
      isRead,
    } = await this.#memory.change(account, (saved, now) => {
      if (!this.#isReady({ ...choice, saved, now })) {
        return { facts: [], out: null };
      }

      this.#stage = mine;

      return { facts: [shown], out: saved };
    });

    if (before === null) {
      return;
    }

    // A button, another account or the end may have taken the place.
    if (this.#stage === mine) {
      this.#stage = FREE;
    }

    // What cannot be written down cannot be kept from coming again tomorrow. And where nothing can be read, they may have said no.
    const canForget = rule.isUrgent ? isRead : isKept;

    // A call may have begun while it was written.
    if (!canForget || !this.#canShow(choice)) {
      await this.#memory.takeBack(account, shown, before);

      return;
    }

    if (rule.run === null) {
      this.#open(name, subject, "tact");

      return;
    }

    if (!(await this.#run(name, rule.run))) {
      await this.#memory.takeBack(account, shown, before);
    }
  }

  /** Whether the system took it. What it did with it, it tells nobody. */
  async #run(name: string, run: () => unknown) {
    const mine: Stage = { status: "running", since: this.#clock.now() };

    this.#stage = mine;

    try {
      await run();
    } catch (error) {
      if (this.#stage === mine) {
        this.#stage = FREE;
      }

      this.#broken.set(name, this.#clock.now());
      this.#report(error);

      return false;
    }

    this.#tell({ type: "shown", ask: name, by: "tact" });

    return true;
  }

  #open(name: string, { id, value }: Subject, by: "tact" | "person") {
    const open: Open = {
      name,
      ...(value === undefined ? {} : { about: value }),
      answer: (said) => {
        if (this.#findOpen() !== open) {
          return;
        }

        this.#stage = FREE;
        this.#calm();
        this.#soon(() => {
          this.#remember({
            type: "answered",
            ask: name,
            about: id,
            answer: said,
          });
        });
        this.#tell({ type: "answered", ask: name, answer: said });
        this.#wake();
      },
    };

    this.#stage = { status: "open", open };
    this.#tell({ type: "shown", ask: name, by });
    this.#wake();

    if (this.#countSeen() > 1 && !this.#isCrowdKnown) {
      this.#isCrowdKnown = true;
      this.#report(
        new Error(
          `Tact: ${this.#countSeen()} components draw, so "${name}" is there more than once. Call useAsk in one.`,
        ),
      );
    }
  }
}
