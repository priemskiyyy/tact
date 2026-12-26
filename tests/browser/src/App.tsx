import { TactProvider } from "@priemskiyyy/tact-react";
import { Profiler, StrictMode } from "react";
import { Page } from "src/Page";
import { seen, tact } from "src/tact";

const countPage = () => {
  seen.page += 1;
};

export const App = () => (
  <StrictMode>
    <TactProvider tact={tact}>
      <Profiler id="page" onRender={countPage}>
        <Page />
      </Profiler>
    </TactProvider>
  </StrictMode>
);
