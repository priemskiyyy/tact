import { useTact } from "@priemskiyyy/tact-react";
import "./tact.js";

export const useWrong = () => {
  const { moment, show } = useTact();

  // @ts-expect-error -- The system draws a rating, also seen from outside of the package.
  show("rating");
  // @ts-expect-error -- The hooks know the moments of this app.
  moment("svaed");
};
