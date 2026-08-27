import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { useAuth } from "./useAuth";
import { useWebSocket } from "./useWebSocket";
import { useNotificationToasts } from "./useNotificationToasts";
import { useQuotations } from "./useQuotations";
import { useSales } from "./useSales";
import { useProducts } from "./useProducts";
import { useAppData } from "./useAppData";
import * as db from "@/utils/db";
import { notifySuccess, notifyWarning, notifyError, parseError } from "@/lib/helpers";
import { apiRequest, apiUrl } from "@/lib/api";
import { FakeWebSocket } from "@/test/fakeWebSocket";
import type {
  Conversation,
  Invoice,
  MainTab,
  Message,
  Product,
} from "@/types";
import { server } from "@/test/mocks/server";
import { makeQueryWrapper } from "@/test/testQuery";

const TOKEN = "tok";

beforeEach(async () => {
  FakeWebSocket.reset();
  await db.clearAllOfflineCache();
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("X1 logout wipes auth storage and offline cache", () => {
  it("clears tokens, IDB conversations/messages and meta", async () => {
    await db.saveOfflineConversations(
      [{ conversation_id: 5, peer_id: 9, peer_name: "P", peer_role: "customer" } as Conversation],
      TOKEN
    );
    await db.saveOfflineMessages(
      [{ id: 1, conversation_id: 5, content: "x", message_type: "text", created_at: "t" } as Message],
      5,
      TOKEN
    );
    await db.saveOfflineMeta("currentUser", { id: 1 });
    sessionStorage.setItem("chatcrm_token", TOKEN);
    localStorage.setItem("chatcrm_role", "business");

    server.use(http.post("*/auth/logout", () => HttpResponse.json({ ok: true })));
    const { result } = renderHook(() => useAuth());
    await act(async () => {});

    await act(async () => {
      result.current.signOut();
    });

    expect(sessionStorage.getItem("chatcrm_token")).toBeNull();
    expect(localStorage.getItem("chatcrm_role")).toBeNull();
    expect(await db.getOfflineConversations(TOKEN)).toEqual([]);
    expect(await db.getOfflineMessages(5, TOKEN)).toEqual([]);
    expect(await db.getOfflineMeta("currentUser")).toBeNull();
  });
});

describe("X2 websocket messages drive real notification toasts", () => {
  function mountWired(selectedConversation: number | null, activeTab: MainTab) {
    vi.stubGlobal("WebSocket", FakeWebSocket);
    const toasts = renderHook(() =>
      useNotificationToasts({
        token: TOKEN,
        activeTabRef: { current: activeTab },
        selectedConversationRef: { current: selectedConversation },
        reload: vi.fn(),
      })
    );
    const opts = {
      token: TOKEN,
      currentUser: { id: 1 },
      selectedConversation,
      activeTabRef: { current: activeTab },
      setError: vi.fn(),
      authedLoadRef: { current: vi.fn().mockResolvedValue(undefined) },
      triggerNotificationToast: toasts.result.current.triggerNotificationToast,
      updateNotifications: toasts.result.current.updateNotifications,
      notifyBrowserRef: { current: vi.fn() },
      conversations: [
        { conversation_id: 7, peer_id: 2, peer_name: "Alice", peer_role: "customer" },
        { conversation_id: 8, peer_id: 3, peer_name: "Bob", peer_role: "customer" },
      ] as Conversation[],
      setConversations: vi.fn(),
      setMessages: vi.fn(),
      setSocket: vi.fn(),
      setOnlineUsers: vi.fn(),
      setChatLoading: vi.fn(),
      messageCache: { current: {} as Record<number, Message[]> },
    };
    renderHook(() => useWebSocket(opts as never));
    const socket = FakeWebSocket.instances.at(-1)!;
    socket.simulateOpen();
    return { toasts, opts, socket };
  }

  it("message for a background conversation raises a toast", async () => {
    const { toasts, socket } = mountWired(8, "overview");

    await act(async () => {
      socket.simulateMessage(
        JSON.stringify({
          id: 91,
          conversation_id: 7,
          sender_id: 2,
          content: "hello there",
          message_type: "text",
          created_at: new Date().toISOString(),
        })
      );
    });

    expect(toasts.result.current.activeToast).toMatchObject({
      id: "91",
      conversation_id: 7,
      message_preview: "hello there",
    });
  });

  it("message for the open chat on the chat tab stays silent but marks read", async () => {
    let readHits = 0;
    server.use(http.post("*/chat/conversations/7/read", () => { readHits += 1; return HttpResponse.json({ ok: true }); }));
    const { toasts } = mountWired(7, "chat");
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    const baselineReads = readHits; // mount itself posts an initial read receipt

    await act(async () => {
      FakeWebSocket.instances.at(-1)!.simulateMessage(
        JSON.stringify({
          id: 92,
          conversation_id: 7,
          sender_id: 2,
          content: "in-room",
          message_type: "text",
          created_at: new Date().toISOString(),
        })
      );
      await new Promise((r) => setTimeout(r, 30));
    });

    expect(toasts.result.current.activeToast).toBeNull();
    expect(readHits).toBe(baselineReads + 1);
  });
});

describe("X3 quotation confirmation flows into invoice generation", () => {
  it("order created from a quotation is the one invoiced next", async () => {
    let confirmBody: Record<string, unknown> | null = null;
    let confirmedQuotationId = "";
    let invoicedOrderId = "";
    server.use(
      http.post("*/quotations/77/confirm-order", async ({ request }) => {
        confirmBody = (await request.json()) as Record<string, unknown>;
        confirmedQuotationId = "77";
        return HttpResponse.json({ id: 501 });
      }),
      http.post("*/invoices/generate/501", async () => {
        invoicedOrderId = "501";
        return HttpResponse.json({ id: 9001 });
      })
    );

    const noop = vi.fn();
    const quotations = renderHook(() =>
      useQuotations({
        token: TOKEN,
        currentUser: { id: 8 } as never,
        selectedConversation: null,
        products: [],
        activeProducts: [],
        profileForm: { default_address: "12 Ship Rd" } as never,
        searchUsers: vi.fn().mockResolvedValue([]),
        authedLoad: noop,
        notifySuccess,
        notifyWarning,
        notifyError,
        parseError,
        apiRequest,
        apiUrl,
      } as never)
    );
    const sales = renderHook(() =>
      useSales({
        token: TOKEN,
        authedLoad: noop,
        orders: [],
        setOrders: noop,
        invoices: [],
        quotations: [],
        orderStatuses: [],
        selectedConversation: null,
        selectedConversationMeta: null,
        payingInvoice: null,
        setPayingInvoice: noop,
        handleSendMessage: noop,
      } as never)
    );

    await act(async () => {
      const ok = await quotations.result.current.confirmOrderFromQuotation(77);
      expect(ok).toBe(true);
    });
    expect(confirmedQuotationId).toBe("77");
    expect(confirmBody).toMatchObject({ delivery_address: "12 Ship Rd" });

    await act(async () => {
      sales.result.current.setInvoiceOrderId("501");
    });
    await act(async () => {
      await sales.result.current.generateInvoice();
    });
    expect(invoicedOrderId).toBe("501");
  });
});

describe("X4 business product creation is visible to customer catalog polling", () => {
  it("created product shows up in the customer catalog query", async () => {
    vi.useFakeTimers();
    try {
      const catalog: Product[] = [{ id: 1, name: "Old" } as Product];
      server.use(
        http.get("*/products/", () => HttpResponse.json(catalog)),
        http.post("*/products", async ({ request }) => {
          const body = (await request.json()) as Product;
          const created = { ...body, id: 2 };
          catalog.push(created);
          return HttpResponse.json(created);
        })
      );

      // Business side creates
      const biz = renderHook(() =>
        useProducts({ products: catalog, token: TOKEN, authedLoad: vi.fn() })
      );
      await act(async () => {});
      await act(async () => {
        biz.result.current.setProductForm({ name: "New", price: 5 } as unknown as never);
      });
      await act(async () => {
        await biz.result.current.saveProduct({ preventDefault: () => {} } as never);
      });
      expect(catalog.map((p) => p.id)).toEqual([1, 2]);

      // Customer catalog query picks it up (mount fetch + poll tick)
      const opts = {
        token: TOKEN,
        role: "customer" as const,
        currentUser: { id: 8 } as never,
        setCurrentUser: vi.fn(),
        setProfileForm: vi.fn(),
        setConversations: vi.fn(),
        updateNotifications: vi.fn(),
        messageCache: { current: {} },
        scrollPositionCache: { current: {} },
        draftsCache: { current: {} },
        setError: vi.fn(),
        businessConversations: [
          { conversation_id: 1, peer_id: 42, peer_name: "B", peer_role: "business" },
        ] as never,
        selectedConversationMeta: null,
      } as unknown as Parameters<typeof useAppData>[0];
      const { wrapper } = makeQueryWrapper();
      const customer = renderHook(() => useAppData(opts), { wrapper });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(4500);
      });

      expect(customer.result.current.selectedBusinessCatalogId).toBe(42);
      expect(customer.result.current.products.map((p) => p.id)).toEqual([1, 2]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("X5 unread badge flow across websocket + conversation state", () => {
  it("increments badge for background rooms, skips self-sent messages", async () => {
    vi.stubGlobal("WebSocket", FakeWebSocket);
    const conversations: Conversation[] = [
      { conversation_id: 7, peer_id: 2, peer_name: "Alice", peer_role: "customer", unread_count: 0 },
      { conversation_id: 8, peer_id: 3, peer_name: "Bob", peer_role: "customer", unread_count: 4 },
    ];
    const opts = {
      token: TOKEN,
      currentUser: { id: 1 },
      selectedConversation: 8,
      activeTabRef: { current: "overview" as MainTab },
      setError: vi.fn(),
      authedLoadRef: { current: vi.fn().mockResolvedValue(undefined) },
      triggerNotificationToast: vi.fn(),
      updateNotifications: vi.fn(),
      notifyBrowserRef: { current: vi.fn() },
      conversations,
      setConversations: vi.fn(),
      setMessages: vi.fn(),
      setSocket: vi.fn(),
      setOnlineUsers: vi.fn(),
      setChatLoading: vi.fn(),
      messageCache: { current: {} as Record<number, Message[]> },
    };
    renderHook(() => useWebSocket(opts as never));
    const socket = FakeWebSocket.instances.at(-1)!;
    socket.simulateOpen();

    const incoming = async (id: number, convId: number, senderId: number) => {
      await act(async () => {
        socket.simulateMessage(
          JSON.stringify({
            id,
            conversation_id: convId,
            sender_id: senderId,
            content: `m${id}`,
            message_type: "text",
            created_at: new Date().toISOString(),
          })
        );
      });
    };

    await incoming(101, 7, 2); // peer -> badge +1 on conv 7
    let updater = opts.setConversations.mock.calls.at(-1)?.[0] as (p: Conversation[]) => Conversation[];
    expect(updater(conversations).find((c) => c.conversation_id === 7)?.unread_count).toBe(1);

    await incoming(102, 8, 3); // peer -> badge 4 -> 5
    updater = opts.setConversations.mock.calls.at(-1)?.[0] as (p: Conversation[]) => Conversation[];
    expect(updater(conversations).find((c) => c.conversation_id === 8)?.unread_count).toBe(5);

    await incoming(103, 8, 1); // own echo -> untouched
    updater = opts.setConversations.mock.calls.at(-1)?.[0] as (p: Conversation[]) => Conversation[];
    expect(updater(conversations).find((c) => c.conversation_id === 8)?.unread_count).toBe(4);

    // dashboard tab -> both peer messages toast; own echo never does
    expect(opts.triggerNotificationToast).toHaveBeenCalledTimes(2);
  });
});
