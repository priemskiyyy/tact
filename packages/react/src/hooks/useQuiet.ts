import { useEffect } from "react";
import { useTact } from "src/hooks/useTact";

/**
 * Nothing comes while this is mounted and `why` is not `null`: a call, an
 * error, another dialog.
 *
 * @example
 * ```tsx
 * useQuiet(dialogs.length > 0 ? "dialog" : null);
 * ```
 */
export const useQuiet = (why: string | null) => {
  const { quiet } = useTact();

  useEffect(() => {
    if (why === null) {
      return;
    }

    return quiet(why);
  }, [quiet, why]);
};
