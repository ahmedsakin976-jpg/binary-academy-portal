import { createContext } from "react";

export const NavigationGuardContext = createContext<(guard: (() => boolean) | null) => void>(() => {});
