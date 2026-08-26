"use client";

import { createContext, useContext } from "react";
import type { MainTab } from "@/types";

// UI slice moved to src/stores/uiStore.ts — context now carries only the
// role-derived bits that still need provider wiring.
export interface UIContextValue {
  tabs: MainTab[];
  manageUser: (action: "suspend" | "activate") => Promise<void>;
}

export const UIContext = createContext<UIContextValue | null>(null);

export function useUIContext(): UIContextValue {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error("useUIContext must be used within UIProvider");
  return ctx;
}
