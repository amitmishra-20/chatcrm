"use client";

import { createContext, useContext, type Dispatch, type SetStateAction } from "react";
import type { MainTab } from "@/types";

export interface UIContextValue {
  mobileMenuOpen: boolean;
  setMobileMenuOpen: Dispatch<SetStateAction<boolean>>;
  showMobileRecords: boolean;
  setShowMobileRecords: Dispatch<SetStateAction<boolean>>;
  mobileProfileDropdownOpen: boolean;
  setMobileProfileDropdownOpen: Dispatch<SetStateAction<boolean>>;
  profileDropdownOpen: boolean;
  setProfileDropdownOpen: Dispatch<SetStateAction<boolean>>;
  zoomedDp: { url: string; name: string } | null;
  setZoomedDp: Dispatch<SetStateAction<{ url: string; name: string } | null>>;
  commandOpen: boolean;
  setCommandOpen: Dispatch<SetStateAction<boolean>>;
  commandQuery: string;
  setCommandQuery: Dispatch<SetStateAction<string>>;
  tabs: MainTab[];
  activeTimezone: string;
  manageUserId: string;
  setManageUserId: Dispatch<SetStateAction<string>>;
  manageUser: (action: "suspend" | "activate") => Promise<void>;
}

export const UIContext = createContext<UIContextValue | null>(null);

export function useUIContext(): UIContextValue {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error("useUIContext must be used within UIProvider");
  return ctx;
}
