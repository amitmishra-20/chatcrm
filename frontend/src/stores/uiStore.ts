"use client";

import { create } from "zustand";
import type { SetStateAction } from "react";
import { getActiveTimezone } from "@/utils/timezone";

type ZoomedDp = { url: string; name: string } | null;
type ThemeMode = "light" | "dark";

export const ACCENTS = [
  { id: "", label: "Ember", swatch: "#C2410C" },
  { id: "blue", label: "Electric Blue", swatch: "#0066FF" },
  { id: "emerald", label: "Emerald", swatch: "#059669" },
  { id: "gold", label: "Gold", swatch: "#D97706" },
  { id: "magenta", label: "Magenta", swatch: "#C026D3" },
] as const;

interface UIStoreState {
  mobileMenuOpen: boolean;
  showProfilePanel: boolean;
  profileDropdownOpen: boolean;
  mobileProfileDropdownOpen: boolean;
  zoomedDp: ZoomedDp;
  commandOpen: boolean;
  commandQuery: string;
  activeTimezone: string;
  manageUserId: string;
  conversationsSidebarOpen: boolean;
  signOutOpen: boolean;
  themeMode: ThemeMode;
  accent: string;

  setMobileMenuOpen: (v: SetStateAction<boolean>) => void;
  setShowProfilePanel: (v: SetStateAction<boolean>) => void;
  setProfileDropdownOpen: (v: SetStateAction<boolean>) => void;
  setMobileProfileDropdownOpen: (v: SetStateAction<boolean>) => void;
  setZoomedDp: (v: SetStateAction<ZoomedDp>) => void;
  setCommandOpen: (v: SetStateAction<boolean>) => void;
  setCommandQuery: (v: SetStateAction<string>) => void;
  setActiveTimezone: (v: SetStateAction<string>) => void;
  setManageUserId: (v: SetStateAction<string>) => void;
  setConversationsSidebarOpen: (v: SetStateAction<boolean>) => void;
  setSignOutOpen: (v: SetStateAction<boolean>) => void;
  setThemeMode: (v: SetStateAction<ThemeMode>) => void;
  setAccent: (v: SetStateAction<string>) => void;
}

export const useUIStore = create<UIStoreState>()((set) => ({
  mobileMenuOpen: false,
  showProfilePanel: false,
  profileDropdownOpen: false,
  mobileProfileDropdownOpen: false,
  zoomedDp: null,
  commandOpen: false,
  commandQuery: "",
  // ponytail: try/catch because module init can run before storage exists
  // (SSR, test polyfills) — falls back to UTC like the server path does.
  activeTimezone: (() => {
    try {
      return typeof window !== "undefined" ? getActiveTimezone() : "UTC";
    } catch {
      return "UTC";
    }
  })(),
  manageUserId: "",
  conversationsSidebarOpen: false,
  signOutOpen: false,
  // ponytail: no persistent "system" mode — system preference seeds the
  // initial choice, after which the user's explicit pick wins.
  themeMode: (() => {
    try {
      if (typeof window === "undefined") return "light";
      const m = localStorage.getItem("ccrm-theme-mode");
      if (m === "light" || m === "dark") return m as ThemeMode;
      if (localStorage.getItem("ccrm-mode") === "dark") return "dark";
      return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    } catch {
      return "light";
    }
  })(),
  accent: (() => {
    try {
      return typeof window !== "undefined" ? localStorage.getItem("ccrm-accent") || "" : "";
    } catch {
      return "";
    }
  })(),

  setMobileMenuOpen: (v) => set((s) => ({ mobileMenuOpen: apply(s.mobileMenuOpen, v) })),
  setShowProfilePanel: (v) => set((s) => ({ showProfilePanel: apply(s.showProfilePanel, v) })),
  setProfileDropdownOpen: (v) => set((s) => ({ profileDropdownOpen: apply(s.profileDropdownOpen, v) })),
  setMobileProfileDropdownOpen: (v) =>
    set((s) => ({ mobileProfileDropdownOpen: apply(s.mobileProfileDropdownOpen, v) })),
  setZoomedDp: (v) => set((s) => ({ zoomedDp: apply(s.zoomedDp, v) })),
  setCommandOpen: (v) => set((s) => ({ commandOpen: apply(s.commandOpen, v) })),
  setCommandQuery: (v) => set((s) => ({ commandQuery: apply(s.commandQuery, v) })),
  setActiveTimezone: (v) => set((s) => ({ activeTimezone: apply(s.activeTimezone, v) })),
  setManageUserId: (v) => set((s) => ({ manageUserId: apply(s.manageUserId, v) })),
  setConversationsSidebarOpen: (v) =>
    set((s) => ({ conversationsSidebarOpen: apply(s.conversationsSidebarOpen, v) })),
  setSignOutOpen: (v) => set((s) => ({ signOutOpen: apply(s.signOutOpen, v) })),
  setThemeMode: (v) =>
    set((s) => {
      const themeMode = apply(s.themeMode, v);
      // ponytail: guard because storage can throw (private mode, quota) — memory stays authoritative
      try {
        localStorage.setItem("ccrm-theme-mode", themeMode);
      } catch {
        // in-memory value is still the source of truth
      }
      return { themeMode };
    }),
  setAccent: (v) =>
    set((s) => {
      const accent = apply(s.accent, v);
      try {
        localStorage.setItem("ccrm-accent", accent);
      } catch {
        // in-memory value is still the source of truth
      }
      return { accent };
    }),
}));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function apply<T>(prev: T, v: SetStateAction<T>): T {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return typeof v === "function" ? (v as any)(prev) : v;
}
