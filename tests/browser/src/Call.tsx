import { useQuiet } from "@priemskiyyy/tact-react";

/** Nothing may come while somebody is on the phone. */
export const Call = () => {
  useQuiet("call");

  return <output>In a call</output>;
};
