import { isAllowed } from "src/testing/isAllowed";
import type { TactEvent } from "src/types/TactEvent";
import type { Happening } from "src/types/testing/internal/Happening";
import type { Page } from "src/types/testing/internal/Page";
import type { Scene } from "src/types/testing/internal/Scene";
import type { Seen } from "src/types/testing/Seen";

/** Everything that happened to one person, and what of it was not allowed. */
export class Diary {
  /** What Tact chose. */
  seen: Seen[] = [];
  wrong: Seen[] = [];

  #scene: Scene;
  #pages: Page[] = [];
  #open: string | null = null;
  #isCalling = false;

  constructor(scene: Scene) {
    this.#scene = scene;
    this.write({ what: "came" });
  }

  write(happening: Happening) {
    this.#pages.push({ ...happening, now: this.#scene.clock.now() });
  }

  /** A call begins, or it is over. */
  call({ isCalling }: { isCalling: boolean }) {
    this.#isCalling = isCalling;
  }

  /** Whatever was open is gone, and nobody answered it. */
  close() {
    this.#open = null;
  }

  hear(event: TactEvent) {
    const { ask: name } = event;
    const about = this.#scene.readAbout(name) ?? "";

    if (event.type === "answered") {
      this.close();
      this.write({ what: "said", name, about, answer: event.answer });

      return;
    }

    if (event.by === "tact") {
      this.#check(name);
    }

    if (this.#scene.isDrawn(name)) {
      this.#open = name;
    }

    this.write({ what: "shown", name, about });
  }

  #check(name: string) {
    const { clock, gap, grace, rules } = this.#scene;
    const seen = { day: this.#scene.getDay(), ask: name };
    const rule = rules.find((one) => one.name === name);

    this.seen.push(seen);

    const isFine =
      rule !== undefined &&
      this.#open === null &&
      !this.#isCalling &&
      isAllowed({
        diary: this.#pages,
        rule,
        now: clock.now(),
        gap,
        grace,
        isSensible: this.#scene.isSensible(name),
        about: this.#scene.readAbout(name),
      });

    if (!isFine) {
      this.wrong.push(seen);
    }
  }
}
