type Listener = () => void;

/** What happened and when, so that somebody else can read it later. */
export const createRecord = () => {
  const listeners = new Set<Listener>();

  let lines: string[] = [];

  return {
    get: () => lines,
    subscribe: (listener: Listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    write: (line: string) => {
      const time = new Date().toISOString().slice(11, 23);

      lines = [...lines, `${time} ${line}`];

      for (const listener of listeners) {
        listener();
      }
    },
  };
};
