import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { useAppData } from "./useAppData";
import * as db from "@/utils/db";
import type { Conversation, MainTab, Message, User } from "@/types";
import { server } from "@/test/mocks/server";
import { makeQueryWrapper } from "@/test/testQuery";
import { vi as vitestVi } from "vitest";

const TOKEN = "tok";

function baseOpts(over: Partial<Parameters<typeof useAppData>[0]> = {}) {
  return {
    token: TOKEN,
    role: "business" as const,
    currentUser: null,
    setCurrentUser: vi.fn(),
    setProfileForm: vi.fn(),
    setConversations: vi.fn(),
    updateNotifications: vi.fn(),
    messageCache: { current: {} as Record<number, Message[]> },
    scrollPositionCache: { current: {} as Record<number, number> },
    draftsCache: { current: {} as Record<number, string> },
    setError: vi.fn(),
    businessConversations: [] as Conversation[],
    selectedConversationMeta: null,
    ...over,
  } as Parameters<typeof useAppData>[0];
}

async function renderD(over?: Partial<Parameters<typeof useAppData>[0]>, passes = 3) {
  const opts = baseOpts(over);
  const { wrapper } = makeQueryWrapper();
  const utils = renderHook(() => useAppData(opts), { wrapper });
  // fake-indexeddb + msw settle on macrotasks; act() alone only drains microtasks.
  // Passes: me/profile resolve -> dependent queries enable -> they fetch -> effects run.
  for (let i = 0; i < passes; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
  }
  return { ...utils, opts };
}

describe("polling cadence (replaces old useDataPoller suite)", () => {
  it("refetches on the 30s reconciliation interval while mounted", async () => {
    vi.useFakeTimers();
    try {
      let hits = 0;
      server.use(http.get("*/quotations/", () => {
        hits += 1;
        return HttpResponse.json([]);
      }));
      await renderD(undefined, 0);
      const before = hits;

      await act(async () => {
        await vitestVi.advanceTimersByTimeAsync(65_000);
      });
      expect(hits).toBeGreaterThanOrEqual(before + 2);
    } finally {
      vi.useRealTimers();
    }
  });
});

beforeEach(async () => {
  await db.clearAllOfflineCache();
  localStorage.clear();
  sessionStorage.setItem("chatcrm_token", TOKEN);
});

describe("D1 full authenticated load (business)", () => {
  it("populates every slice and writes background caches", async () => {
    server.use(
      http.get("*/auth/me", () =>
        HttpResponse.json({ id: 1, role: "business", email: "b@x.com" })
      ),
      http.get("*/quotations/", () => HttpResponse.json([{ id: 1 }])),
      http.get("*/orders/", () => HttpResponse.json([{ id: 2 }])),
      http.get("*/invoices/", () => HttpResponse.json([{ id: 3 }])),
      http.get("*/chat/conversations", () =>
        HttpResponse.json([
          { conversation_id: 5, peer_id: 9, peer_name: "P", peer_role: "customer" },
        ])
      ),
      http.get("*/products/", () => HttpResponse.json([{ id: 10 }])),
      http.get("*/dashboard/business", () => HttpResponse.json({ revenue: 500 })),
      http.get("*/dashboard/due-reminders", () =>
        HttpResponse.json([{ id: 1, title: "due" }])
      )
    );
    const { result } = await renderD();

    expect(result.current.quotations).toEqual([{ id: 1 }]);
    expect(result.current.orders).toEqual([{ id: 2 }]);
    expect(result.current.invoices).toEqual([{ id: 3 }]);
    expect(result.current.products).toEqual([{ id: 10 }]);
    expect(result.current.dashboard).toEqual({ revenue: 500 });
    expect(result.current.orderStatuses).toEqual(["pending", "shipped"]);
    expect(result.current.dueReminders).toEqual([{ id: 1, title: "due" }]);
    // Background caches
    expect((await db.getOfflineConversations(TOKEN)).map((c) => c.conversation_id)).toEqual([5]);
    expect(await db.getOfflineMeta<User>("currentUser")).toMatchObject({ id: 1 });
    expect(await db.getOfflineMeta("profileForm")).toBeTruthy();
  });
});

describe("D2 cache-first rendering survives API failure", () => {
  it("restores user + memory caches from IndexedDB before failing", async () => {
    await db.saveOfflineMeta("currentUser", { id: 7, email: "cached@x.com" });
    await db.saveOfflineConversations(
      [{ conversation_id: 5, peer_id: 9, peer_name: "P", peer_role: "customer" } as Conversation],
      TOKEN
    );
    await db.saveOfflineMessages(
      [{ id: 1, conversation_id: 5, content: "cached msg", message_type: "text", created_at: "t" } as Message],
      5,
      TOKEN
    );

    server.use(http.get("*/auth/me", () => HttpResponse.error()));
    const messageCache = { current: {} as Record<number, Message[]> };
    const setCurrentUser = vi.fn();
    const setError = vi.fn();
    await renderD({ messageCache, setCurrentUser, setError });

    expect(setCurrentUser).toHaveBeenCalledWith(expect.objectContaining({ id: 7 }));
    expect(messageCache.current[5]?.[0]).toMatchObject({ content: "cached msg" });
    expect(setError).toHaveBeenCalled();
  });
});

describe("D3 role-routed dashboards", () => {
  it.each([
    ["admin" as const, "/admin/overview"],
    ["super_admin" as const, "/admin/overview"],
    ["business" as const, "/dashboard/business"],
    ["customer" as const, "/dashboard/customer"],
  ])("%s hits %s", async (role, endpoint) => {
    server.use(
      http.get("*/auth/me", () => HttpResponse.json({ id: 1, role, email: "e@x.com" })),
      http.get(`*${endpoint}`, () => HttpResponse.json({ routedTo: endpoint }))
    );
    const { result } = await renderD({ role });

    if (role === "admin" || role === "super_admin") {
      expect(result.current.adminOverview).toMatchObject({ routedTo: endpoint });
      expect(result.current.dashboard).toBeNull();
    } else {
      expect(result.current.dashboard).toMatchObject({ routedTo: endpoint });
    }
  });
});

describe("D4 customer catalog selection", () => {
  it("defaults to first conversation's peer and refetches products with business_id", async () => {
    let productQuery = "";
    server.use(
      http.get("*/auth/me", () => HttpResponse.json({ id: 8, role: "customer", email: "c@x.com" })),
      http.get("*/products*", ({ request }) => {
        productQuery = new URL(request.url).search;
        return HttpResponse.json([{ id: 77 }]);
      })
    );
    // Conversations arrive from ChatContext AFTER the initial load in production,
    // so populate them via rerender instead of passing at mount.
    const convs = [
      { conversation_id: 1, peer_id: 42, peer_name: "A", peer_role: "business" },
      { conversation_id: 2, peer_id: 43, peer_name: "B", peer_role: "business" },
    ] as Conversation[];
    const opts = baseOpts({ role: "customer", businessConversations: [] });
    const { wrapper } = makeQueryWrapper();
    const utils = renderHook(({ c }: { c: Conversation[] }) => useAppData({ ...opts, businessConversations: c }), {
      initialProps: { c: [] as Conversation[] },
      wrapper,
    });
    for (let i = 0; i < 2; i++) {
      await act(async () => {
        await new Promise((r) => setTimeout(r, 50));
      });
    }
    utils.rerender({ c: convs });
    for (let i = 0; i < 2; i++) {
      await act(async () => {
        await new Promise((r) => setTimeout(r, 50));
      });
    }

    expect(utils.result.current.selectedBusinessCatalogId).toBe(42);
    expect(productQuery).toContain("business_id=42");
    expect(utils.result.current.products).toEqual([{ id: 77 }]);
  });

  it("selected conversation overrides the default catalog", async () => {
    server.use(http.get("*/auth/me", () => HttpResponse.json({ id: 8, role: "customer", email: "c@x.com" })));
    const convs = [
      { conversation_id: 1, peer_id: 42, peer_name: "A", peer_role: "business" },
    ] as Conversation[];
    const { result } = await renderD({
      role: "customer",
      businessConversations: convs,
      selectedConversationMeta: { conversation_id: 2, peer_id: 43, peer_name: "B", peer_role: "business" } as Conversation,
    });
    expect(result.current.selectedBusinessCatalogId).toBe(43);
  });

  it("clears catalog when a customer has no conversations", async () => {
    server.use(http.get("*/auth/me", () => HttpResponse.json({ id: 8, role: "customer", email: "c@x.com" })));
    const { result } = await renderD({ role: "customer", businessConversations: [] });
    expect(result.current.selectedBusinessCatalogId).toBeNull();
  });
});

describe("D5 peer products panel", () => {
  it("loads peer catalog for the open conversation, clears on self/none", async () => {
    server.use(
      http.get("*/auth/me", () => HttpResponse.json({ id: 8, role: "customer", email: "c@x.com" })),
      http.get("*/products*", () => HttpResponse.json([{ id: 501 }]))
    );
    const meta = { conversation_id: 1, peer_id: 90, peer_name: "Peer", peer_role: "business" } as Conversation;
    const { result, rerender } = await renderD({
      role: "customer",
      selectedConversationMeta: meta,
      currentUser: { id: 8 } as User,
    });
    await act(async () => {});
    expect(result.current.peerProducts).toEqual([{ id: 501 }]);

    // Peer === self -> cleared
    const utils2 = await renderD({
      role: "customer",
      selectedConversationMeta: { ...meta, peer_id: 8 } as Conversation,
      currentUser: { id: 8 } as User,
    });
    expect(utils2.result.current.peerProducts).toEqual([]);

    // No conversation -> cleared
    void rerender;
    const utils3 = await renderD({ role: "customer", selectedConversationMeta: null });
    expect(utils3.result.current.peerProducts).toEqual([]);
  });
});

describe("D6 order statuses + reminders resilience", () => {
  it("falls back to empty reminders when the endpoint is missing", async () => {
    server.use(
      http.get("*/dashboard/due-reminders", () => HttpResponse.error()),
      http.get("*/orders/status-options", () => HttpResponse.json({ statuses: ["custom_a"] }))
    );
    const { result } = await renderD();
    expect(result.current.dueReminders).toEqual([]);
    expect(result.current.orderStatuses).toEqual(["custom_a"]);
  });
});

describe("D7 profile form merge", () => {
  it("merges fetched profile under existing draft state", async () => {
    server.use(
      http.get("*/profile/me", () => HttpResponse.json({ default_address: "Server Addr" }))
    );
    const setProfileForm = vi.fn();
    await renderD({ setProfileForm });

    const updater = setProfileForm.mock.calls.at(-1)?.[0] as (prev: Record<string, unknown>) => Record<string, unknown>;
    const merged = typeof updater === "function" ? updater({ email: "keep@x.com" }) : updater;
    expect(merged).toMatchObject({ email: "keep@x.com", default_address: "Server Addr" });
  });
});
