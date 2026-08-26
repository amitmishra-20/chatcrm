import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { http, HttpResponse, delay } from "msw";
import { apiRequest } from "./api";
import { server } from "@/test/mocks/server";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  server.resetHandlers();
});

describe("A1 request construction", () => {
  it.each([
    ["GET"] as const,
    ["POST"] as const,
  ])("%s reaches the API with the right URL and method", async (method) => {
    let seen: { url: string; method: string } | null = null;
    server.use(
      http.all("*/anything", ({ request }) => {
        seen = { url: request.url, method: request.method };
        return HttpResponse.json({ ok: true });
      })
    );
    await apiRequest("/anything", method);
    expect(seen!.method).toBe(method);
    expect(new URL(seen!.url).pathname).toBe("/anything");
  });

  it("explicit token wins over stored token for Authorization header", async () => {
    localStorage.setItem("chatcrm_token", "stored-token");
    let auth: string | null = null;
    server.use(
      http.get("*/whoami", ({ request }) => {
        auth = request.headers.get("authorization");
        return HttpResponse.json({});
      })
    );
    await apiRequest("/whoami", "GET", undefined, "param-token");
    expect(auth).toBe("Bearer param-token");
  });

  it("falls back to localStorage then sessionStorage token", async () => {
    const auths: (string | null)[] = [];
    server.use(
      http.get("*/whoami", ({ request }) => {
        auths.push(request.headers.get("authorization"));
        return HttpResponse.json({});
      })
    );
    sessionStorage.clear();
    localStorage.setItem("chatcrm_token", "ls-token");
    await apiRequest("/whoami");
    localStorage.removeItem("chatcrm_token");
    sessionStorage.setItem("chatcrm_token", "ss-token");
    await apiRequest("/whoami");
    expect(auths).toEqual(["Bearer ls-token", "Bearer ss-token"]);
  });

  it("omits Authorization entirely when no token exists", async () => {
    let auth: string | null = "sentinel";
    server.use(
      http.get("*/whoami", ({ request }) => {
        auth = request.headers.get("authorization");
        return HttpResponse.json({});
      })
    );
    await apiRequest("/whoami");
    expect(auth).toBeNull();
  });
});

describe("A2 body serialization", () => {
  it.each([
    ["object body", { a: 1 }, "application/json", JSON.stringify({ a: 1 })],
    ["URLSearchParams body", new URLSearchParams({ q: "x" }), "application/x-www-form-urlencoded", "q=x"],
  ] as const)("%s", async (_name, body, contentType, raw) => {
    const seen: { ct: string | null; body: string } = { ct: null, body: "" };
    server.use(
      http.post("*/submit", async ({ request }) => {
        seen.ct = request.headers.get("content-type");
        seen.body = await request.text();
        return HttpResponse.json({});
      })
    );
    await apiRequest("/submit", "POST", body as never);
    expect(seen.ct).toBe(contentType);
    expect(seen.body).toBe(raw);
  });

  it("FormData gets no explicit content type from our code", async () => {
    const fd = new FormData();
    fd.append("f", "v");
    let ct: string | null = "unset";
    server.use(
      http.post("*/upload", async ({ request }) => {
        ct = request.headers.get("content-type");
        return HttpResponse.json({});
      })
    );
    await apiRequest("/upload", "POST", fd);
    // Either null (undici adds boundary lazily) or multipart; never json/urlencoded
    expect(ct === null || ct?.startsWith("multipart/form-data")).toBe(true);
  });

  it("undefined body sends no content-type and empty body", async () => {
    const seen: { ct: string | null; body: string } = { ct: "unset", body: "unset" };
    server.use(
      http.post("*/empty", async ({ request }) => {
        seen.ct = request.headers.get("content-type");
        seen.body = await request.text();
        return HttpResponse.json({});
      })
    );
    await apiRequest("/empty", "POST", undefined);
    expect(seen.ct).toBe("application/json");
    expect(seen.body).toBe("");
  });
});

describe("A3 error response parsing", () => {
  it.each([
    ["detail string", { detail: "Email exists" }, "Email exists"],
    ["message string", { message: "Nope" }, "Nope"],
    ["detail array", { detail: [{ msg: "a" }, { msg: "b" }] }, JSON.stringify([{ msg: "a" }, { msg: "b" }])],
  ] as const)("%s surfaces in error.message", async (_name, payload, expected) => {
    server.use(http.get("*/fail", () => HttpResponse.json(payload, { status: 400 })));
    await expect(apiRequest("/fail")).rejects.toThrow(expected);
  });

  it("non-JSON errors keep raw text", async () => {
    server.use(http.get("*/fail", () => new HttpResponse("plain oops", { status: 500 })));
    await expect(apiRequest("/fail")).rejects.toThrow("plain oops");
  });

  it("successful non-JSON responses throw instead of returning garbage", async () => {
    server.use(http.get("*/weird", () => new HttpResponse("<html>", { status: 200 })));
    await expect(apiRequest("/weird")).rejects.toThrow();
  });
});

describe("A4 silent token refresh on 401", () => {
  function installRefreshScenario(opts?: { refreshStatus?: number; refreshDelayMs?: number }) {
    let refreshCalls = 0;
    const secureAuths: string[] = [];
    server.use(
      http.get("*/secure", ({ request }) => {
        const auth = request.headers.get("authorization") || "";
        secureAuths.push(auth);
        if (auth === "Bearer old") return HttpResponse.json({ detail: "expired" }, { status: 401 });
        return HttpResponse.json({ ok: true });
      }),
      http.post("*/auth/refresh", async () => {
        refreshCalls++;
        if (opts?.refreshDelayMs) await delay(opts.refreshDelayMs);
        if (opts?.refreshStatus && opts.refreshStatus !== 200) {
          return HttpResponse.json({ detail: "bad refresh" }, { status: opts.refreshStatus });
        }
        return HttpResponse.json({ access_token: "new-access", refresh_token: "new-refresh" });
      })
    );
    return {
      getRefreshCalls: () => refreshCalls,
      secureAuths,
    };
  }

  it("retries once with refreshed token and persists rotation", async () => {
    localStorage.setItem("chatcrm_token", "old");
    localStorage.setItem("chatcrm_refresh_token", "rt");
    const { getRefreshCalls, secureAuths } = installRefreshScenario();

    let refreshedDetail: string | null = null;
    window.addEventListener("token-refreshed", (e) => (refreshedDetail = (e as CustomEvent).detail));

    const data = await apiRequest<{ ok: boolean }>("/secure");
    expect(data).toEqual({ ok: true });
    expect(getRefreshCalls()).toBe(1);
    expect(secureAuths).toEqual(["Bearer old", "Bearer new-access"]);
    expect(localStorage.getItem("chatcrm_token")).toBe("new-access");
    expect(localStorage.getItem("chatcrm_refresh_token")).toBe("new-refresh");
    expect(refreshedDetail).toBe("new-access");
  });

  it("persists rotated tokens to sessionStorage when session-based", async () => {
    sessionStorage.setItem("chatcrm_token", "old");
    sessionStorage.setItem("chatcrm_refresh_token", "rt");
    installRefreshScenario();
    await apiRequest<{ ok: boolean }>("/secure");
    expect(sessionStorage.getItem("chatcrm_token")).toBe("new-access");
    expect(localStorage.getItem("chatcrm_token")).toBeNull();
  });

  it("concurrent 401s trigger exactly one refresh and both retry", async () => {
    localStorage.setItem("chatcrm_token", "old");
    localStorage.setItem("chatcrm_refresh_token", "rt");
    const { getRefreshCalls } = installRefreshScenario({ refreshDelayMs: 40 });

    const [a, b] = await Promise.all([
      apiRequest<{ ok: boolean }>("/secure"),
      apiRequest<{ ok: boolean }>("/secure"),
    ]);
    expect(a).toEqual({ ok: true });
    expect(b).toEqual({ ok: true });
    expect(getRefreshCalls()).toBe(1);
  });

  it("failed refresh clears tokens, fires session-expired, throws Session expired", async () => {
    localStorage.setItem("chatcrm_token", "old");
    localStorage.setItem("chatcrm_refresh_token", "rt");
    installRefreshScenario({ refreshStatus: 401 });

    let expiredFired = false;
    window.addEventListener("session-expired", () => (expiredFired = true));

    await expect(apiRequest("/secure")).rejects.toThrow("Session expired");
    expect(expiredFired).toBe(true);
    expect(localStorage.getItem("chatcrm_token")).toBeNull();
    expect(localStorage.getItem("chatcrm_refresh_token")).toBeNull();
    expect(sessionStorage.getItem("chatcrm_token")).toBeNull();
  });

  it("never attempts refresh for login/refresh paths or without a saved refresh token", async () => {
    let refreshCalls = 0;
    server.use(
      http.post("*/auth/login", () => HttpResponse.json({ detail: "bad creds" }, { status: 401 })),
      http.post("*/auth/refresh", () => {
        refreshCalls++;
        return HttpResponse.json({});
      })
    );
    await expect(apiRequest("/auth/login", "POST", { u: "x" })).rejects.toThrow("bad creds");
    expect(refreshCalls).toBe(0);

    localStorage.setItem("chatcrm_token", "old");
    server.use(
      http.get("*/secure2", () => HttpResponse.json({ detail: "no" }, { status: 401 }))
    );
    await expect(apiRequest("/secure2")).rejects.toThrow("no");
    expect(refreshCalls).toBe(0);
  });
});
