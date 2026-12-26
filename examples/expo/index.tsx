import { registerRootComponent } from "expo";
import { App } from "src/App";
import { setups } from "src/setups";

// Nobody is asked by this. It only begins to count.
for (const { record, tact } of setups) {
  tact.start().catch((error: unknown) => {
    record.write(String(error));
  });
  tact.moment("opened");
}

registerRootComponent(App);
