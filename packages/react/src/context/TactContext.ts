import { createContext } from "react";
import type { RegisteredTact } from "src/types/RegisteredTact";

export const TactContext = createContext<RegisteredTact | undefined>(undefined);
