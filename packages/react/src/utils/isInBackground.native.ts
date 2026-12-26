import { AppState } from "react-native";
import type { AppStateStatus } from "react-native";

// Any other state counts as being there, also one that nobody knows yet. Or Tact would be silent for good, and nobody would notice.
const AWAY = new Set<string>([
  "background",
  "inactive",
] satisfies AppStateStatus[]);

/** The phone is locked, or shows another app or a dialog of its own. The build for React Native has this one instead of the one beside it. */
export const isInBackground = () => AWAY.has(AppState.currentState ?? "active");
