import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { useAuth } from "./useAuth";
import * as db from "@/utils/db";
import { server } from "@/test/mocks/server";
import { toast } from "sonner";

let logoutCalls = 0;
beforeEach(() => {
  logoutCalls = 0;
  server.use(
    http.post("*/auth/logout", () => {
      logoutCalls++;
      return HttpResponse.json({ ok: true });
    })
  );
});

async function renderAuth() {
  const utils = renderHook(() => useAuth());
  await act(async () => {});
  return utils;
}

describe("AU1 initial state", () => {
  it("starts unauthenticated and hydrates to true", async () => {
    const { result } = await renderAuth();
    expect(result.current.token).toBe("");
    expect(result.current.role).toBe("customer");
    expect(result.current.currentUser).toBeNull();
    expect(result.current.authHydrated).toBe(true);
  });
});

describe("AU2/AU3 session restore", () => {
  it("restores token+role from localStorage", async () => {
    localStorage.setItem("chatcrm_token", "tok-ls");
    localStorage.setItem("chatcrm_role", "business");
    const { result } = await renderAuth();
    expect(result.current.token).toBe("tok-ls");
    expect(result.current.role).toBe("business");
  });

  it("falls back to sessionStorage when localStorage is empty", async () => {
    sessionStorage.setItem("chatcrm_token", "tok-ss");
    sessionStorage.setItem("chatcrm_role", "admin");
    const { result } = await renderAuth();
    expect(result.current.token).toBe("tok-ss");
    expect(result.current.role).toBe("admin");
  });
});

describe("AU4/AU5 handleLoginSuccess storage split", () => {
  it("rememberMe=true persists to localStorage including refresh token", async () => {
    const { result } = await renderAuth();
    act(() => result.current.handleLoginSuccess("t1", "customer", true, "r1"));
    expect(localStorage.getItem("chatcrm_token")).toBe("t1");
    expect(localStorage.getItem("chatcrm_role")).toBe("customer");
    expect(localStorage.getItem("chatcrm_refresh_token")).toBe("r1");
    expect(sessionStorage.getItem("chatcrm_token")).toBeNull();
    expect(result.current.token).toBe("t1");
    expect(toast.success).toHaveBeenCalledWith("Login successful", expect.any(Object));
  });

  it("rememberMe=false persists to sessionStorage only", async () => {
    const { result } = await renderAuth();
    act(() => result.current.handleLoginSuccess("t2", "business", false, "r2"));
    expect(sessionStorage.getItem("chatcrm_token")).toBe("t2");
    expect(sessionStorage.getItem("chatcrm_role")).toBe("business");
    expect(sessionStorage.getItem("chatcrm_refresh_token")).toBe("r2");
    expect(localStorage.getItem("chatcrm_token")).toBeNull();
  });
});

describe("AU6 handleRegisterSuccess", () => {
  it("always persists to localStorage", async () => {
    const { result } = await renderAuth();
    act(() => result.current.handleRegisterSuccess("reg-tok", "super_admin", "reg-r"));
    expect(localStorage.getItem("chatcrm_token")).toBe("reg-tok");
    expect(localStorage.getItem("chatcrm_role")).toBe("super_admin");
    expect(localStorage.getItem("chatcrm_refresh_token")).toBe("reg-r");
    expect(toast.success).toHaveBeenCalledWith("Registration successful", expect.any(Object));
  });
});

describe("remembered session survives a remount (no re-login next day)", () => {
  it("login with rememberMe=true restores the session on a fresh mount", async () => {
    const first = await renderAuth();
    act(() => first.result.current.handleLoginSuccess("persist", "business", true, "rp"));
    first.unmount();

    const second = await renderAuth();
    expect(second.result.current.token).toBe("persist");
    expect(second.result.current.role).toBe("business");
  });

  it("session-only login is not restored from a cold start (sessionStorage cleared)", async () => {
    const first = await renderAuth();
    act(() => first.result.current.handleLoginSuccess("ephemeral", "customer", false, "re"));
    // a closed browser clears sessionStorage, so the next visit starts empty
    sessionStorage.clear();

    const second = await renderAuth();
    expect(second.result.current.token).toBe("");
    expect(second.result.current.role).toBe("customer");
  });
});

describe("register session survives a remount", () => {
  it("restores the session from the persistent registration", async () => {
    const first = await renderAuth();
    act(() => first.result.current.handleRegisterSuccess("reg-persist", "super_admin", "rr"));
    first.unmount();

    const second = await renderAuth();
    expect(second.result.current.token).toBe("reg-persist");
    expect(second.result.current.role).toBe("super_admin");
  });
});

describe("AU7 signOut", () => {
  it("clears all storage + offline cache and calls logout when a token exists", async () => {
    localStorage.setItem("chatcrm_token", "tok");
    localStorage.setItem("chatcrm_role", "customer");
    localStorage.setItem("chatcrm_refresh_token", "r");
    sessionStorage.setItem("chatcrm_token", "tok");
    await db.addToOutbox({ temp_id: "x", conversation_id: 1, content: "c", timestamp: "now" });

    const { result } = await renderAuth();
    // hook restored token "tok"
    await act(async () => {
      result.current.signOut();
    });

    expect(logoutCalls).toBe(1);
    expect(localStorage.getItem("chatcrm_token")).toBeNull();
    expect(localStorage.getItem("chatcrm_role")).toBeNull();
    expect(localStorage.getItem("chatcrm_refresh_token")).toBeNull();
    expect(sessionStorage.getItem("chatcrm_token")).toBeNull();
    expect(await db.getOutbox()).toEqual([]);
    expect(result.current.token).toBe("");
    expect(result.current.currentUser).toBeNull();
  });

  it("skips the API call when there is no token", async () => {
    const { result } = await renderAuth();
    await act(async () => {
      result.current.signOut();
    });
    expect(logoutCalls).toBe(0);
  });
});
