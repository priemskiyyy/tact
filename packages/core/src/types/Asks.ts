import type { Ask } from "src/types/Ask";

/** All popups of an app by their name. The first one that may, wins. */
export type Asks<Moment extends string = string> = {
  [name: string]: Ask<Moment>;
};
