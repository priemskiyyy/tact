import { hydrateRoot } from "react-dom/client";
import { App } from "src/App";
import { seen, tact } from "src/tact";

declare global {
  interface Window {
    tact: typeof tact;
    seen: typeof seen;
  }
}

const root = document.getElementById("root");

if (root === null) {
  throw new Error("The page has no root.");
}

hydrateRoot(root, <App />, {
  onRecoverableError: (error) => {
    console.error(error);
  },
});
await tact.start();

// The tests wait for these two.
window.seen = seen;
window.tact = tact;
