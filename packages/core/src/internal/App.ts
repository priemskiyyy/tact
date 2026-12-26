import { LATE } from "src/internal/late";
import { withLimit } from "src/internal/withLimit";
import type { Clock } from "src/types/Clock";
import type { Rule } from "src/types/internal/Rule";
import type { Subject } from "src/types/internal/Subject";

type AppOptions = { clock: Clock; report: (error: unknown) => void };

/** What only the app knows. It may break, hang, or answer with something else. */
export class App {
  #clock: Clock;
  #report: (error: unknown) => void;

  constructor({ clock, report }: AppOptions) {
    this.#clock = clock;
    this.#report = report;
  }

  /** `null` is nothing to ask about. */
  readSubject({ about }: Rule): Subject | null {
    if (about === null) {
      return { id: "", value: undefined };
    }

    try {
      const value = about() ?? null;

      if (value === null) {
        return null;
      }

      return { id: String(value), value };
    } catch (error) {
      this.#report(error);

      return null;
    }
  }

  /** Whether it makes sense at all. Most apps know it at once, and only a promise has to be waited for. */
  isSensible({ name, when }: Rule): boolean | Promise<boolean> {
    if (when === null) {
      return true;
    }

    try {
      const answer: unknown = when();

      // Not every promise is a `Promise`: React Native brought its own for years.
      if (typeof answer === "object") {
        return this.#waitForWhen(name, answer);
      }

      return answer === true;
    } catch (error) {
      this.#report(error);

      return false;
    }
  }

  async #waitForWhen(name: string, answer: unknown) {
    try {
      const said: unknown = await withLimit(answer, this.#clock);

      if (said === LATE) {
        throw new Error(`Tact: "when" of "${name}" took longer than 10s.`);
      }

      return said === true;
    } catch (error) {
      this.#report(error);

      return false;
    }
  }
}
