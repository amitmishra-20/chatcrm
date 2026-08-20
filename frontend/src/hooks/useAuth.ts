import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import { notifySuccess } from "@/lib/helpers";
import * as db from "@/utils/db";
import type { Role, User } from "@/types";
// [DUMMY-AUTH] — Remove this import to revert
import { DUMMY_TOKEN } from "@/lib/dummy-data";

export function useAuth() {
  const [authHydrated, setAuthHydrated] = useState(false);
  const [token, setToken] = useState("");
  const [role, setRole] = useState<Role>("customer");
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Restore session from storage on mount
  // [DUMMY-AUTH] — Revert this entire useEffect to original (see dummy-data.ts for instructions)
  useEffect(() => {
    const storedToken =
      localStorage.getItem("chatcrm_token") ||
      (typeof window !== "undefined" ? sessionStorage.getItem("chatcrm_token") : null);
    const storedRole = (localStorage.getItem("chatcrm_role") ||
      (typeof window !== "undefined" ? sessionStorage.getItem("chatcrm_role") : null)) as Role | null;
    if (storedToken && storedRole) {
      setToken(storedToken);
      setRole(storedRole);
    } else {
      // [DUMMY-AUTH] Auto-login: inject dummy token so the app skips the login screen
      setToken(DUMMY_TOKEN);
      setRole("business");
      localStorage.setItem("chatcrm_token", DUMMY_TOKEN);
      localStorage.setItem("chatcrm_role", "business");
    }
    setAuthHydrated(true);
  }, []);

  // Listen for token refresh events fired by the api layer
  useEffect(() => {
    const handleRefresh = (e: Event) => {
      const newToken = (e as CustomEvent).detail;
      setToken(newToken);
    };

    window.addEventListener("token-refreshed", handleRefresh);
    return () => {
      window.removeEventListener("token-refreshed", handleRefresh);
    };
  }, []);

  const signOut = useCallback(() => {
    if (token) {
      apiRequest("/auth/logout", "POST", undefined, token).catch(() => { });
    }
    setToken("");
    setCurrentUser(null);
    db.clearAllOfflineCache().catch(() => {});
    localStorage.removeItem("chatcrm_token");
    localStorage.removeItem("chatcrm_refresh_token");
    localStorage.removeItem("chatcrm_role");
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("chatcrm_token");
      sessionStorage.removeItem("chatcrm_refresh_token");
      sessionStorage.removeItem("chatcrm_role");
    }
  }, [token]);

  const handleLoginSuccess = useCallback(
    (
      loginToken: string,
      userRole: Role,
      rememberMe: boolean,
      refreshToken?: string,
    ) => {
      setToken(loginToken);
      setRole(userRole);
      if (rememberMe) {
        localStorage.setItem("chatcrm_token", loginToken);
        localStorage.setItem("chatcrm_role", userRole);
        if (refreshToken) {
          localStorage.setItem("chatcrm_refresh_token", refreshToken);
        }
      } else {
        sessionStorage.setItem("chatcrm_token", loginToken);
        sessionStorage.setItem("chatcrm_role", userRole);
        if (refreshToken) {
          sessionStorage.setItem("chatcrm_refresh_token", refreshToken);
        }
      }
      notifySuccess("Login successful");
    },
    [],
  );

  const handleRegisterSuccess = useCallback(
    (registerToken: string, userRole: Role, refreshToken?: string) => {
      setToken(registerToken);
      setRole(userRole);
      localStorage.setItem("chatcrm_token", registerToken);
      localStorage.setItem("chatcrm_role", userRole);
      if (refreshToken) {
        localStorage.setItem("chatcrm_refresh_token", refreshToken);
      }
      notifySuccess("Registration successful");
    },
    [],
  );

  return {
    authHydrated,
    token,
    role,
    currentUser,
    setToken,
    setRole,
    setCurrentUser,
    signOut,
    handleLoginSuccess,
    handleRegisterSuccess,
  };
}