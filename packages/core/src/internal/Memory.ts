import { LATE } from "src/internal/late";
import { withLimit } from "src/internal/withLimit";
import { createSaved } from "src/rules/createSaved";
import { findOwn } from "src/rules/findOwn";
import { readSaved } from "src/rules/readSaved";
import { record } from "src/rules/record";
import { settle } from "src/rules/settle";
import { trustTime } from "src/rules/trustTime";
import type { Clock } from "src/types/Clock";
import type { Account } from "src/types/internal/Account";
import type { Fact } from "src/types/internal/Fact";
import type { Saved } from "src/types/internal/Saved";
import type { Shown } from "src/types/internal/Shown";
import type { Storage } from "src/types/Storage";

type MemoryOptions = {
  storage: Storage;
  clock: Clock;
  report: (error: unknown) => void;
};

/** What happened now, and what whoever asked wants to know. */
type Decision<Out> = { facts: Fact[]; out: Out };

type Change<Out> = {
  out: Out;
  /** Whether it will still be known tomorrow. */
  isKept: boolean;
  /** Whether what they said before is known at all. */
  isRead: boolean;
};

/** How whoever signs in first on this phone gets what the guest did before. */
type Handover = {
  account: Account;
  guest: Account;
  /** What was said before the sign-in is still about the guest. Then everything has to be read once, and in the end the guest has to go. */
  step: "waits" | "reads" | "leaves";
  /** Whoever signed out meanwhile was forgotten, and may turn out to be this guest. */
  isLaterForgotten: boolean;
};

/** Before anybody signs in. */
const GUEST = "tact";

/** Says that somebody signed in on this phone. No account has this key. */
const SIGNED_IN = "tact-signed-in";

const getKey = (who?: string) => {
  if (who === undefined) {
    return GUEST;
  }

  return `${GUEST}:${who}`;
};

const createAccount = ({
  key,
  isLater,
  now,
}: Pick<Account, "key" | "isLater"> & { now: number }): Account => ({
  key,
  isLater,
  text: undefined,
  read: createSaved(now),
  unsaved: [],
  heir: null,
  isForgotten: false,
});

/** Something that began for the guest may end after they signed in. */
const follow = (account: Account) => account.heir ?? account;

/** What was read, and what happened since then. */
const recall = ({ read, unsaved }: Account) =>
  unsaved.reduce((saved, { fact, now }) => record(saved, fact, now), read);

const toText = (account: Account) => JSON.stringify(recall(account));

/** Whoever only looks never came. Somebody whose record went missing did. */
const didCome = (account: Account) => {
  const nothing = createSaved(account.read.since);

  return (
    account.unsaved.length > 0 ||
    (account.text ?? null) !== null ||
    toText(account) !== JSON.stringify(nothing)
  );
};

/**
 * What is written down. One thing after the other, and read again each time,
 * because another tab writes too. Whatever a storage does not take now is kept
 * here for each account, and written later.
 */
export class Memory {
  #storage: Storage;
  #clock: Clock;
  #report: (error: unknown) => void;
  #line: Promise<unknown> = Promise.resolve();
  /** Everybody who was here since the app started. */
  #accounts = new Map<string, Account>();
  /** Until nothing of the first guest is left in the storage. */
  #handover: Handover | null = null;
  /** The first guest was removed, so whoever is a guest next has no record. One need not look for that. */
  #isGuestGone = false;
  /** What the storage got for a key and never said yes to, and `null` for what it has to remove. It may be there, or still on its way. */
  #sent = new Map<string, (string | null)[]>();
  /** What does not work, and was told. */
  #broken = new Set<string>();
  /** So many calls took too long, and may still do something. */
  #late = 0;
  /** Whoever stood in line when the storage did not answer is still there. */
  #stuck = 0;

  constructor({ storage, clock, report }: MemoryOptions) {
    this.#storage = storage;
    this.#clock = clock;
    this.#report = report;
  }

  /** `who` is here now. Whoever comes back finds what could not be written before. */
  open(who?: string) {
    const key = getKey(who);
    const known = this.#accounts.get(key);

    if (known !== undefined) {
      return known;
    }

    const guest = this.#accounts.get(GUEST);

    const account = createAccount({
      key,
      // The very first one is there before anybody can sign in.
      isLater: key === GUEST && this.#accounts.size > 0,
      now: this.#clock.now(),
    });

    // Until somebody signs in, there is only the guest.
    if (guest !== undefined && this.#accounts.size === 1) {
      const handover: Handover = {
        account,
        guest,
        step: "waits",
        isLaterForgotten: false,
      };

      this.#handover = handover;
      this.#queue(() => {
        handover.step = "reads";
      }).catch(this.#report);
      // Whoever signs out later is another guest.
      this.#accounts.delete(GUEST);
    }

    if (key === GUEST && this.#isGuestGone) {
      account.text = null;
    }

    this.#accounts.set(key, account);

    return account;
  }

  isFor({ key }: Account, who?: string) {
    return key === getKey(who);
  }

  /** `decide` gets what is known right now, and gives back what happened. */
  change<Out>(
    whose: Account,
    decide: (saved: Saved, now: number) => Decision<Out>,
  ): Promise<Change<Out>> {
    // It may be a while until the storage gets to it, and it happened now.
    const said = this.#clock.now();

    return this.#queue(async () => {
      const canRead = await this.#read(whose);
      const account = follow(whose);
      const now = this.#clock.now();
      const { facts, out } = decide(recall(account), now);
      const isRead = account.text !== undefined;

      account.unsaved.push(
        ...facts.map((fact) => ({ fact, now: trustTime(said, now) })),
      );

      const isKept = canRead && (await this.#write(account));

      const all = [...this.#accounts.values()];

      if (isKept && all.some((one) => this.#isUnsaved(one))) {
        this.#queue(() => this.#saveAll()).catch(this.#report);
      }

      return { out, isKept, isRead };
    });
  }

  /** `shown` was written down before it was shown, and then nobody saw it. `before` is what was known until then. */
  takeBack(whose: Account, shown: Shown, before: Saved): Promise<unknown> {
    const kept = findOwn(before.asks, shown.ask) ?? null;

    const unseen: Fact = {
      ...shown,
      type: "unseen",
      before: kept,
      last: before.last,
    };

    return this.change(whose, () => {
      const account = follow(whose);
      const others = account.unsaved.filter(({ fact }) => fact !== shown);

      const wasWritten = others.length === account.unsaved.length;

      account.unsaved = others;

      // What was never written only has to be forgotten, and so has what went with its account.
      if (!wasWritten || whose.isForgotten) {
        return { facts: [], out: null };
      }

      return { facts: [unseen], out: null };
    });
  }

  /** For a deleted account, with what they did before they signed in. Nothing that was still on its way brings it back. */
  forget(account: Account) {
    const next = createAccount({ ...account, now: this.#clock.now() });

    this.#queue(async () => {
      account.isForgotten = true;

      if (account.isLater && this.#handover !== null) {
        this.#handover.isLaterForgotten = true;
      } else {
        await this.#try("remove", () => this.#send(account.key, null));
      }

      // Whatever was read until now says nothing about whoever comes next.
      next.read = createSaved(this.#clock.now());
      next.text = null;

      await this.#tidy(account);
    }).catch(this.#report);

    this.#accounts.set(account.key, next);

    return next;
  }

  /** What could not be written is tried once more, for everybody. It is over when nothing is on its way any more, also no popup that takes several steps. */
  async flush() {
    this.#queue(() => this.#saveAll()).catch(this.#report);

    let line: Promise<unknown> | undefined;

    while (line !== this.#line) {
      line = this.#line;
      await line;
    }
  }

  /** Whether the storage may say something else than what is known here. */
  #isUnsaved(account: Account) {
    if (didCome(account) && account.text !== toText(account)) {
      return true;
    }

    return this.#isHeir(account) || this.#listSent(account.key).length > 0;
  }

  #listSent(key: string) {
    return this.#sent.get(key) ?? [];
  }

  async #saveAll() {
    await this.#try("read", () => this.#takeOver());

    // It may have arrived when that guest was gone already, and nobody else is a guest who would write over it.
    if (
      this.#isGuestGone &&
      !this.#accounts.has(GUEST) &&
      this.#listSent(GUEST).length > 0
    ) {
      const isAlone = this.#late === 0;

      const isRemoved = await this.#try("remove", () =>
        this.#send(GUEST, null),
      );

      if (isRemoved && isAlone) {
        this.#sent.delete(GUEST);
      }
    }

    // A later guest comes after the heir, and may be written as soon as that one is.
    for (const account of this.#accounts.values()) {
      if (this.#isUnsaved(account) && (await this.#read(account))) {
        await this.#write(account);
      }
    }
  }

  #queue<Out>(work: () => Out | Promise<Out>) {
    const next = this.#line.then(work);

    // Whatever breaks does not stop those behind it.
    const goOn = () => {};

    this.#line = next.then(goOn, goOn);

    return next;
  }

  /** Whether it worked. What does not is told once, until it works again: whoever hears of it may say something that has to be written, too. */
  async #try(what: "read" | "write" | "remove", work: () => Promise<void>) {
    // Whoever stood in line while the storage did not answer does not wait once more. Only what has to go is tried all the same.
    if (this.#stuck > 0 && what !== "remove") {
      return false;
    }

    try {
      await work();
      this.#broken.delete(what);

      return true;
    } catch (error) {
      if (!this.#broken.has(what)) {
        this.#broken.add(what);
        this.#report(error);
      }

      return false;
    }
  }

  /** A storage that never answers must not hold up everything behind it. */
  async #call<Out>(ask: () => Out | Promise<Out>) {
    const answer = ask();

    // `localStorage` answers at once.
    if (typeof answer !== "object") {
      return answer;
    }

    const said = await withLimit(answer, this.#clock);

    if (said !== LATE) {
      return said;
    }

    // It may have written something old on top of what is new.
    const goOn = () => {
      this.#late -= 1;
      this.#queue(() => this.#saveAll()).catch(this.#report);
    };

    this.#late += 1;
    this.#stuck += 1;
    this.#line
      .then(() => {
        this.#stuck -= 1;
      })
      .catch(this.#report);
    Promise.resolve(answer).then(goOn, goOn);

    throw new Error("Tact: the storage took longer than 10s.");
  }

  /** What the storage holds, or `null`. */
  async #find(key: string) {
    return (await this.#call(() => this.#storage.getItem(key))) ?? null;
  }

  /** `null` removes it. `was` is what stood there until now. */
  async #put(key: string, text: string | null, was: string | null = null) {
    await this.#call(() => {
      if (text === null) {
        return this.#storage.removeItem(key);
      }

      return this.#storage.setItem(key, text);
    });

    const found = await this.#find(key);

    // Many an app catches what a full storage throws, and tells nobody. If something else is there now, another tab was faster.
    const isIgnored = text === null ? found !== null : found === was;

    if (isIgnored) {
      throw new Error("Tact: the storage says yes, and keeps what it had.");
    }
  }

  /** As long as it does not say yes, it may be there or not. */
  async #send(key: string, text: string | null, was?: string | null) {
    this.#sent.set(key, [...this.#listSent(key), text]);
    await this.#put(key, text, was);

    // Only this one. The same text may be on its way once more, and one that arrived since the last look was not seen yet.
    const others = [...this.#listSent(key)];

    others.splice(others.lastIndexOf(text), 1);
    this.#sent.set(key, others);
  }

  /** What is still there is about the first guest, and has to go before there is another one. */
  #isTaken(account: Account) {
    return account.isLater && this.#handover !== null;
  }

  /** Whoever has what the guest did. As soon as that is written down, the guest has to go. */
  #isHeir({ key }: Account) {
    return (
      this.#handover?.step === "leaves" && this.#handover.account.key === key
    );
  }

  async #load(account: Account) {
    // What stands there is about whoever came after them.
    if (account.isForgotten) {
      return;
    }

    if (this.#isTaken(account)) {
      account.text = null;

      return;
    }

    const { key } = account;
    const isAlone = this.#late === 0;
    const text = await this.#find(key);
    const sent = this.#listSent(key);

    // What we sent ourselves says nothing new, however late it arrived. And what should be gone by now is about somebody who was forgotten.
    const isKnown =
      text === account.text || sent.includes(text) || sent.includes(null);

    // Another tab wrote, or it is the first time.
    if (!isKnown) {
      account.read = readSaved(
        text,
        account.unsaved[0]?.now ?? this.#clock.now(),
      );
    }

    account.text = text;

    if (isAlone) {
      this.#sent.delete(key);
    }
  }

  async #read(whose: Account) {
    const isRead = await this.#try("read", async () => {
      await this.#takeOver();
      await this.#load(follow(whose));
    });

    const account = follow(whose);
    const now = this.#clock.now();

    account.read = settle(account.read, now);
    account.unsaved = account.unsaved.map((one) => ({
      fact: one.fact,
      now: trustTime(one.now, now),
    }));

    return isRead;
  }

  async #write(account: Account) {
    if (account.isForgotten) {
      return false;
    }

    if (!didCome(account)) {
      await this.#tidy(account);

      return true;
    }

    const text = toText(account);

    if (this.#isTaken(account)) {
      return false;
    }

    if (
      text !== account.text &&
      !(await this.#try("write", () =>
        this.#send(account.key, text, account.text),
      ))
    ) {
      return false;
    }

    account.text = text;
    account.read = recall(account);
    account.unsaved = [];

    await this.#tidy(account);

    return true;
  }

  /** The first one who signs in on this phone takes over what happened before. Whoever comes later starts anew. */
  async #takeOver() {
    if (this.#handover?.step !== "reads") {
      return;
    }

    const { account, guest, isLaterForgotten } = this.#handover;
    const didSignIn = (await this.#find(SIGNED_IN)) !== null;

    await this.#load(guest);
    await this.#load(account);

    // Whoever never came has nothing to hand over.
    const hasGuest = didCome(guest);

    if (!didSignIn) {
      this.#handover.step = "leaves";

      this.#pass(guest, account);

      // Whoever was here before has a record of their own, and the one of the guest goes.
      if (account.text !== null) {
        guest.isForgotten = true;
      } else if (hasGuest) {
        account.read = guest.read;
      }

      // It cannot wait for the next one of this key, who may have something to write that does not fit.
      if (account.isForgotten) {
        await this.#tidy(account);
      }

      return;
    }

    // So the guest is only a guest, and the same one who is there after a sign-out.
    this.#handover = null;

    if (isLaterForgotten) {
      guest.isForgotten = true;
      await this.#try("remove", () => this.#send(GUEST, null));

      return;
    }

    if (hasGuest) {
      const later = this.open();

      later.read = guest.read;
      later.text = guest.text;
      this.#pass(guest, later);
    }
  }

  #pass(guest: Account, heir: Account) {
    heir.unsaved = [...guest.unsaved, ...heir.unsaved];
    guest.unsaved = [];
    guest.heir = heir;
  }

  async #tidy(account: Account) {
    if (!this.#isHeir(account)) {
      return;
    }

    const isTidy = await this.#try("remove", async () => {
      await this.#send(GUEST, null);
      await this.#put(SIGNED_IN, "true");
    });

    if (isTidy) {
      this.#handover = null;
      this.#isGuestGone = true;
    }
  }
}
