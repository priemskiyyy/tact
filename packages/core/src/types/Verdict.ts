/**
 * Why a popup is shown, or not. `rule` is the word of the options that says
 * so, and `why` is a sentence for a person.
 *
 * @example
 * ```ts
 * const { premium } = await tact.explain();
 *
 * if (premium.status === "waits" && premium.rule === "gap") {
 *   console.log(premium.why, premium.until);
 * }
 * ```
 */
export type Verdict =
  | { status: "shown" }
  /** At the next good moment. */
  | { status: "ready" }
  | {
      status: "waits";
      rule:
        | "about"
        | "when"
        | "after"
        | "every"
        | "quiet"
        | "grace"
        | "gap"
        /** Nobody draws it. */
        | "subscribe"
        | "start";
      why: string;
      /** `null` where it waits for something that has no time. */
      until: Date | null;
    }
  | {
      status: "over";
      /** `once`: it has no `every`. */
      rule: "answer" | "once" | "times";
      why: string;
    };
