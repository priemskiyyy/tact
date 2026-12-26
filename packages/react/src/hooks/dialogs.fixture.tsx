import { createContext, use, useCallback, useMemo, useState } from "react";
import type { PropsWithChildren, ReactNode } from "react";
import { useQuiet } from "src/hooks/useQuiet";

type Dialog = { node: ReactNode; isClosing: boolean };
type Dialogs = { open: (node: ReactNode) => void; close: () => void };

const DialogsContext = createContext<Dialogs>({
  open: () => {},
  close: () => {},
});

export const useDialogs = () => use(DialogsContext);

/**
 * How most apps do it: a call opens a dialog, one place draws them all, and
 * one that closes stays until its animation is over. The button ends that.
 */
export const DialogsProvider = ({ children }: PropsWithChildren) => {
  const [dialog, setDialog] = useState<Dialog | null>(null);

  const open = useCallback((node: ReactNode) => {
    setDialog({ node, isClosing: false });
  }, []);

  const close = useCallback(() => {
    setDialog((now) => now && { ...now, isClosing: true });
  }, []);

  useQuiet(dialog === null ? null : "dialog");

  return (
    <DialogsContext value={useMemo(() => ({ open, close }), [open, close])}>
      {children}
      {dialog?.node}
      {dialog?.isClosing === true ? (
        <button onClick={() => setDialog(null)}>animation is over</button>
      ) : null}
    </DialogsContext>
  );
};
