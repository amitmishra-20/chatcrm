"use client";

import { createContext, useContext, type Dispatch, type SetStateAction } from "react";
import type { Role, User } from "@/types";

export interface AuthContextValue {
  token: string;
  role: Role;
  currentUser: User | null;
  setCurrentUser: Dispatch<SetStateAction<User | null>>;
  signOut: () => void;
  authHydrated: boolean;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuthContext(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuthContext must be used within AuthProvider");
  return ctx;
}
