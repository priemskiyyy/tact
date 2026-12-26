import { assertUnreachable } from "src/internal/assertUnreachable";
import { MOMENTS } from "src/laws/plans.fixture";
import type { Health, Plan, Step } from "src/laws/plans.fixture";
import { Tact } from "src/Tact";
import { createTestClock } from "src/testing/createTestClock";
import { createTestStorage } from "src/testing/createTestStorage";
import { isAllowed } from "src/testing/isAllowed";
import type { Answer } from "src/types/Answer";
import type { Ask } from "src/types/Ask";
import type { Duration } from "src/types/Duration";
import type { Often } from "src/types/Often";
import type { Storage } from "src/types/Storage";
import type { Happening } from "src/types/testing/internal/Happening";
import type { ModelRule } from "src/types/testing/internal/ModelRule";
import type { Page } from "src/types/testing/internal/Page";

const HOUR = 3_600_000;
const PAUSE = 1_000;

/** What one tab knows of somebody: the pages that it read, and those that it could not write yet. */
type Person = {
  /** The book as it was read last. `null`: never. */
  book: Page[] | undefined | null;
  read: Page[];
  unsaved: Page[];
};

type Tab = {
  tact: Tact;
  who: string | undefined;
  /** Everybody who used this tab. */
  people: Map<string | undefined, Person>;
  /** Who signed in first in this tab, and the guest before them. `null`: nobody, or it is decided who gets the book of the guest. */
  first: {
    who: string;
    guest: Person;
    /** Whoever was forgotten until then. */
    gone: Set<string | undefined>;
  } | null;
  didSignIn: boolean;
  /** Who has the book of the guest, and has not written it down yet. */
  heir: string | null;
  open: { name: string; about: string } | null;
  calls: (() => void)[];
  /** Until when each trouble in this tab lasts. Whoever signs in then is the same person. */
  troubles: number[];
};

const createPerson = (): Person => ({ book: null, read: [], unsaved: [] });

const toHours = (span: number): Duration => `${span / HOUR}h`;

/** An app with random rules, and the diary of everybody who uses it. After each step both have to say the same. */
export class World {
  /** How often each thing happened, so that a proof that proves nothing is found. */
  seen = new Map<string, number>();

  #plan: Plan;
  #time = createTestClock();
  #kept = createTestStorage();
  #health: Health = "well";
  #books = new Map<string | undefined, Page[]>();
  #didSignIn = false;
  #abouts = new Map<string, string | null>();
  #senses = new Map<string, boolean>();
  #tabs: Tab[] = [];
  #active = 0;
  #errors: string[] = [];

  constructor(plan: Plan) {
    this.#plan = plan;

    for (const { name, hasAbout } of plan.rules) {
      this.#abouts.set(name, hasAbout ? "x" : "");
    }
  }

  async live() {
    for (let tab = 0; tab < this.#plan.tabs; tab += 1) {
      this.#tabs.push(await this.#openApp(undefined));
    }

    for (const step of this.#plan.steps) {
      await this.#take(step, this.#getTab());
      await this.#compare(this.#getTab());
    }

    if (this.#errors.length > 0) {
      throw new Error(`Nobody expected ${this.#errors.join(", ")}.`);
    }
  }

  #getTab() {
    const tab = this.#tabs[this.#active];

    if (tab === undefined) {
      throw new Error(`There is no tab ${this.#active}.`);
    }

    return tab;
  }

  #getNow() {
    return this.#time.clock.now();
  }

  #mark(what: string) {
    this.seen.set(what, (this.seen.get(what) ?? 0) + 1);
  }

  async #idle() {
    for (const { tact } of this.#tabs) {
      for (let step = 0; step < 40; step += 1) {
        await Promise.resolve();
      }

      await tact.flush();
    }
  }

  // ---- The app.

  #createStorage(): Storage {
    return {
      getItem: (key) => {
        if (this.#health === "locked") {
          throw new Error("storage");
        }

        return this.#kept.getItem(key);
      },
      setItem: (key, value) => {
        if (this.#health !== "well") {
          throw new Error("storage");
        }

        this.#kept.setItem(key, value);
      },
      removeItem: this.#kept.removeItem,
    };
  }

  #createAsk({
    name,
    after,
    every,
    times,
    hasWhen,
    hasAbout,
    isUrgent,
  }: ModelRule): Ask {
    const about = () => this.#abouts.get(name) ?? null;
    const when = () => this.#senses.get(name) ?? true;

    const repeats =
      every === null
        ? {}
        : { every: toHours(every), ...(times !== null && { times }) };

    const toOften = ({ often, isInDays }: (typeof after)[number]): Often => {
      if (isInDays) {
        return `${often} days`;
      }

      return often;
    };

    const base = {
      after: Object.fromEntries(
        after.map((need) => [need.moment, toOften(need)]),
      ),
      ...repeats,
    };

    if (hasWhen) {
      return { ...base, when, isUrgent, ...(hasAbout && { about }) };
    }

    if (hasAbout) {
      return { ...base, about, isUrgent };
    }

    return base;
  }

  async #openApp(who: string | undefined) {
    const { rules, gap, grace } = this.#plan;

    const tact: Tact = new Tact({
      moments: MOMENTS,
      asks: Object.fromEntries(
        rules.map((rule) => [rule.name, this.#createAsk(rule)]),
      ),
      storage: this.#createStorage(),
      clock: this.#time.clock,
      gap: toHours(gap),
      grace: toHours(grace),
      onError: (error) => {
        const text = String(error);

        if (text !== "Error: storage" && !text.includes("nothing to ask")) {
          this.#errors.push(text);
        }
      },
    });

    tact.subscribe(() => {});
    await tact.start(who);

    const tab: Tab = {
      tact,
      who,
      people: new Map(),
      first: null,
      didSignIn: false,
      heir: null,
      open: null,
      calls: [],
      troubles: [],
    };

    this.#signIn(tab, who);

    return tab;
  }

  // ---- The diary.

  #getPerson(tab: Tab) {
    return this.#findPerson(tab, tab.who);
  }

  #findPerson(tab: Tab, who: string | undefined) {
    const known = tab.people.get(who);

    if (known !== undefined) {
      return known;
    }

    const person = createPerson();

    tab.people.set(who, person);

    return person;
  }

  #signIn(tab: Tab, who: string | undefined) {
    if (who !== undefined && !tab.didSignIn) {
      tab.didSignIn = true;
      tab.first = {
        who,
        guest: tab.people.get(undefined) ?? createPerson(),
        gone: new Set(),
      };
      tab.people.delete(undefined);
    }

    Object.assign(tab, { who, open: null });
    this.#write(tab, { what: "came" });
  }

  /** The first account on this phone gets the book of the guest as soon as somebody can read it. No other one ever does. */
  #inherit(tab: Tab) {
    if (tab.first === null) {
      return;
    }

    const { who, guest, gone } = tab.first;

    tab.first = null;
    this.#open(tab, undefined, guest);

    // Somebody was here before. So the guest is only a guest, and the same one who is there after a sign-out.
    const isGuest = this.#didSignIn;
    const next = isGuest ? undefined : who;

    if (!isGuest) {
      tab.heir = who;
    }

    // Whoever is gone takes along what they did before.
    if (gone.has(next)) {
      this.#books.delete(undefined);

      return;
    }

    const person = this.#findPerson(tab, next);
    const didCome = guest.book !== undefined || guest.unsaved.length > 0;

    person.unsaved.unshift(...guest.unsaved);

    if (isGuest && didCome) {
      Object.assign(person, { book: guest.book, read: guest.read });
    }

    if (isGuest) {
      return;
    }

    this.#open(tab, who, person);

    if (person.book === undefined && didCome) {
      person.read = guest.read;
    }
  }

  /** The heir writes first, and then the guest is gone. */
  #settle(tab: Tab) {
    if (tab.heir === null) {
      return;
    }

    const heir = this.#findPerson(tab, tab.heir);

    this.#save(tab, tab.heir, heir);

    if (heir.read.length > 1) {
      this.#mark("a guest signs in");
    }

    this.#books.delete(undefined);
    this.#didSignIn = true;
    tab.heir = null;

    const nextGuest = this.#findPerson(tab, undefined);

    // Their book was just taken away, so it is known that there is none.
    if (nextGuest.book === null) {
      nextGuest.book = undefined;
    }
  }

  /** Puts new pages at the end. A book that cannot be read or written now is written later. */
  #write(tab: Tab, ...happenings: Happening[]) {
    const now = this.#getNow();

    this.#getPerson(tab).unsaved.push(
      ...happenings.map((one) => ({ ...one, now })),
    );
    this.#read(tab);
  }

  #open(tab: Tab, who: string | undefined, person: Person) {
    // The book of the guest is for the heir, and whoever is a guest now does not look into it.
    const isTaken = who === undefined && tab.heir !== null;
    const book = isTaken ? undefined : this.#books.get(who);

    // Another tab wrote, or it is the first time.
    if (book !== person.book) {
      Object.assign(person, { book, read: book ?? [] });
    }
  }

  #save(tab: Tab, who: string | undefined, person: Person) {
    if (person.unsaved.length === 0) {
      return;
    }

    this.#open(tab, who, person);

    const all = [...person.read, ...person.unsaved];

    this.#books.set(who, all);
    Object.assign(person, { book: all, read: all, unsaved: [] });
  }

  #read(tab: Tab) {
    const person = this.#getPerson(tab);

    if (this.#health !== "locked") {
      this.#inherit(tab);
    }

    // Whoever comes after the first guest has no book, and one need not look for that.
    const isLater = tab.who === undefined && tab.heir !== null;

    if (this.#health !== "locked" || isLater) {
      this.#open(tab, tab.who, person);
    }

    // Nothing is known of this one, so they are new.
    if (person.read.length + person.unsaved.length === 0) {
      person.read = [{ what: "came", now: this.#getNow() }];
    }

    if (this.#health !== "well") {
      return;
    }

    this.#settle(tab);
    tab.people.forEach((one, who) => {
      this.#save(tab, who, one);
    });
  }

  #isAllowed(tab: Tab, rule: ModelRule) {
    const { gap, grace } = this.#plan;
    const { read, unsaved } = this.#getPerson(tab);

    return isAllowed({
      diary: [...read, ...unsaved],
      rule,
      now: this.#getNow(),
      gap,
      grace,
      isSensible: !rule.hasWhen || (this.#senses.get(rule.name) ?? true),
      about: this.#abouts.get(rule.name) ?? null,
    });
  }

  /** Who comes after a good moment. */
  #findNext(tab: Tab) {
    if (tab.open !== null || tab.calls.length > 0) {
      return null;
    }

    const next = this.#plan.rules.find((rule) => this.#isAllowed(tab, rule));

    if (next === undefined) {
      return null;
    }

    const wasRead = this.#getPerson(tab).book !== null;

    // What cannot be written down may come again tomorrow, so only what is urgent comes. And not even that where they may have said no.
    if (this.#health !== "well" && (!next.isUrgent || !wasRead)) {
      return null;
    }

    return next.name;
  }

  // ---- What happens, in both of them.

  async #take(step: Step, tab: Tab) {
    this.#mark(step.act);

    if (step.act === "moment") {
      this.#write(tab, { what: "moment", name: step.moment });
      tab.tact.moment(step.moment);
      await this.#time.pass(PAUSE, () => this.#idle());
      this.#read(tab);

      const name = this.#findNext(tab);
      const got = tab.tact.now()?.name ?? null;
      const was = tab.open?.name ?? null;

      if (got !== (name ?? was)) {
        throw new Error(`The diary says ${name ?? was}, and Tact ${got}.`);
      }

      if (name !== null) {
        this.#mark("shown");
        this.#show(tab, name, this.#abouts.get(name) ?? "");
      }

      return;
    }

    if (step.act === "pass") {
      await this.#time.pass(step.span, () => this.#idle());

      return;
    }

    if (step.act === "answer") {
      tab.tact.now()?.answer(step.answer);
      this.#answer(tab, step.answer);

      return;
    }

    if (step.act === "about") {
      const rule = this.#findRule(step.ask);

      if (rule.hasAbout) {
        this.#abouts.set(rule.name, step.about);
      }

      return;
    }

    if (step.act === "when") {
      this.#senses.set(this.#findRule(step.ask).name, step.isSensible);

      return;
    }

    if (step.act === "hush") {
      tab.tact.quiet("bug", toHours(step.span));
      this.#write(tab, { what: "hushed", span: step.span });
      tab.troubles.push(this.#getNow() + step.span);

      return;
    }

    if (step.act === "call") {
      tab.calls.push(tab.tact.quiet("call"));

      return;
    }

    if (step.act === "hang up") {
      tab.calls.pop()?.();

      return;
    }

    if (step.act === "button") {
      const { name } = this.#findRule(step.ask);
      const about = this.#abouts.get(name) ?? null;

      tab.tact.show(name);

      if (about !== null && tab.open?.name !== name) {
        this.#answer(tab, "later");
        this.#show(tab, name, about);
      }

      return;
    }

    if (step.act === "elsewhere") {
      const { name } = this.#findRule(step.ask);
      const about = this.#abouts.get(name) ?? null;
      const isOpen = tab.open?.name === name;

      tab.tact.answer(name, step.answer);

      if (isOpen) {
        this.#answer(tab, step.answer);
      } else if (about !== null) {
        this.#write(
          tab,
          { what: "shown", name, about },
          { what: "said", name, about, answer: step.answer },
        );
      }

      return;
    }

    if (step.act === "reopen") {
      await tab.tact.dispose();
      this.#tabs[this.#active] = await this.#openApp(tab.who);

      return;
    }

    if (step.act === "crash") {
      this.#tabs[this.#active] = await this.#openApp(tab.who);

      return;
    }

    if (step.act === "account") {
      await tab.tact.start(step.who);

      if (step.who !== tab.who) {
        this.#signIn(tab, step.who);
        this.#bringTrouble(tab);
      }

      return;
    }

    if (step.act === "forget") {
      await tab.tact.forget();
      this.#forget(tab);

      return;
    }

    if (step.act === "storage") {
      this.#health = step.health;

      return;
    }

    if (step.act === "tab") {
      this.#active = Math.min(step.tab, this.#tabs.length - 1);

      return;
    }

    assertUnreachable(step);
  }

  #bringTrouble(tab: Tab) {
    const rest = Math.max(...tab.troubles, 0) - this.#getNow();

    if (rest > 0) {
      this.#mark("trouble before a sign-in");
      this.#write(tab, { what: "hushed", span: rest });
    }
  }

  #forget(tab: Tab) {
    const { who, first, heir } = tab;
    const isBookOfOther = who === undefined && (first ?? heir) !== null;

    if (!isBookOfOther) {
      this.#books.delete(who);
    }

    // What they did before they signed in goes too. Now, or when it is known whose that is.
    if (heir !== null && heir === who) {
      this.#books.delete(undefined);
    }

    first?.gone.add(who);
    // It is known that there is nothing.
    tab.people.set(who, { ...createPerson(), book: undefined });
    tab.open = null;
    tab.troubles = [];
  }

  /** `explain` has to know the same as the diary, for every single one. */
  async #compare(tab: Tab) {
    await this.#idle();
    this.#read(tab);

    const said = Object.entries(await tab.tact.explain()).map(
      ([name, { status }]) => [name, status === "ready", status === "shown"],
    );

    const expected = this.#plan.rules.map((rule) => {
      const isOpen = tab.open?.name === rule.name;
      const isFree = !isOpen && tab.calls.length === 0;

      return [rule.name, isFree && this.#isAllowed(tab, rule), isOpen];
    });

    if (JSON.stringify(said) !== JSON.stringify(expected)) {
      throw new Error(
        `Ready and shown are ${JSON.stringify(expected)}, and explain says ${JSON.stringify(said)}. The diary: ${JSON.stringify(this.#getPerson(tab))}`,
      );
    }
  }

  #findRule(index: number) {
    const { rules } = this.#plan;
    const rule = rules[index % rules.length];

    if (rule === undefined) {
      throw new Error("A life without rules.");
    }

    return rule;
  }

  #show(tab: Tab, name: string, about: string) {
    tab.open = { name, about };
    this.#write(tab, { what: "shown", name, about });
  }

  #answer(tab: Tab, answer: Answer) {
    if (tab.open === null) {
      return;
    }

    this.#mark(`said ${answer}`);
    this.#write(tab, { what: "said", ...tab.open, answer });
    tab.open = null;
  }
}
