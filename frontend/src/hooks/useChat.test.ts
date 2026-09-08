import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { useChat } from "./useChat";
import type { Conversation, MainTab, Quotation, QuoteLine, User } from "@/types";
import { server } from "@/test/mocks/server";
import { FakeWebSocket } from "@/test/fakeWebSocket";
import * as db from "@/utils/db";
import { toast } from "sonner";

function setNavigatorOnline(value: boolean) {
  Object.defineProperty(window.navigator, "onLine", { value, configurable: true });
}

const user: User = {
  id: 1,
  user_id: "me",
  first_name: "Me",
  last_name: "Self",
  mobile_number: "",
  email: "me@x.com",
  role: "business",
};

const conv7: Conversation = {
  conversation_id: 7,
  peer_id: 55,
  peer_name: "Peer",
  peer_role: "customer",
  unread_count: 0,
};

function makeDeps() {
  return {
    token: "tok",
    role: "business" as const,
    currentUser: user,
    activeTabRef: { current: "chat" as MainTab },
    setError: vi.fn(),
    setConversationsSidebarOpen: vi.fn(),
    authedLoadRef: { current: vi.fn().mockResolvedValue(undefined) },
    triggerNotificationToast: vi.fn(),
    updateNotifications: vi.fn(),
    notifyBrowserRef: { current: vi.fn() },
    setQuotationsRef: { current: vi.fn() },
    setOffersByQuotationRef: { current: vi.fn() },
    setChatQuoteLinesRef: { current: vi.fn() },
    setChatQuoteValidityRef: { current: vi.fn() },
    setChatQuoteDiscountRef: { current: vi.fn() },
    setChatQuoteShippingRef: { current: vi.fn() },
  };
}

async function renderChat(depsOver: Partial<ReturnType<typeof makeDeps>> = {}) {
  const deps = { ...makeDeps(), ...depsOver };
  setNavigatorOnline(false); // avoid mount-drain races; tests control sync explicitly
  const utils = renderHook(() => useChat(deps as never));
  await act(async () => {});
  return { deps, ...utils };
}

async function selectConversation(utils: Awaited<ReturnType<typeof renderChat>>, convId: number) {
  await act(async () => {
    utils.result.current.setSelectedConversation(convId);
  });
}

beforeEach(async () => {
  FakeWebSocket.reset();
  vi.stubGlobal("WebSocket", FakeWebSocket);
  await db.clearAllOfflineCache();
  server.use(
    http.get("*/chat/messages/:convId", () =>
      HttpResponse.json([
        { id: 11, conversation_id: 7, sender_id: 55, message_type: "text", content: "seeded", created_at: "2026-01-02T08:00:00Z" },
      ])
    ),
    http.post("*/chat/conversations/:convId/read", () => HttpResponse.json({ ok: true })),
    http.post("*/chat/messages/:convId", async ({ request }) => {
      const body = (await request.json()) as { content: string };
      return HttpResponse.json({
        id: `srv-${body.content}`,
        conversation_id: 7,
        sender_id: 1,
        message_type: "text",
        content: body.content,
        created_at: "2026-01-02T09:00:00Z",
      });
    }),
    http.get("*/notifications", () => HttpResponse.json([]))
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  setNavigatorOnline(true);
});

describe("CS1 offline send queues to outbox", () => {
  it("appends optimistic message, queues it, clears draft and informs the user", async () => {
    const utils = await renderChat();
    await selectConversation(utils, 7);
    await act(async () => {
      utils.result.current.setConversations([conv7]);
    });

    await act(async () => {
      await utils.result.current.handleSendMessage("hello offline");
    });

    expect(utils.result.current.messages.some((m) => m.content === "hello offline" && m.isSending)).toBe(true);
    const outbox = await db.getOutbox();
    expect(outbox).toHaveLength(1);
    expect(outbox[0].content).toBe("hello offline");
    expect(await db.getOfflineMeta("draft_7")).toBe("");
    expect(toast.info).toHaveBeenCalledWith("Message queued offline", expect.any(Object));
  });
});

describe("CS2 online send goes through the socket", () => {
  it("sends raw content over an open socket and does NOT queue", async () => {
    const utils = await renderChat();
    await selectConversation(utils, 7);
    await act(async () => {
      setNavigatorOnline(true);
      window.dispatchEvent(new Event("online"));
    });
    FakeWebSocket.last.simulateOpen();
    await act(async () => {});

    await act(async () => {
      await utils.result.current.handleSendMessage("direct hello");
    });

    expect(FakeWebSocket.last.sent).toContain("direct hello");
    expect(await db.getOutbox()).toEqual([]);
    // optimistic entry present while awaiting echo
    expect(utils.result.current.messages.some((m) => m.content === "direct hello")).toBe(true);
  });
});

describe("CS3 product card payload", () => {
  it("serializes a product card JSON through the send path", async () => {
    const utils = await renderChat();
    await selectConversation(utils, 7);
    await act(async () => {
      setNavigatorOnline(true);
      window.dispatchEvent(new Event("online"));
    });
    FakeWebSocket.last.simulateOpen();
    await act(async () => {});

    await act(async () => {
      utils.result.current.handleSendProductCard({
        product_id: "P1",
        name: "Widget",
        unit_price: 10,
        sku_code: "SKU-P1",
      } as never);
    });

    const sent = FakeWebSocket.last.sent.map((raw) => JSON.parse(raw));
    const card = sent.find((p) => p.type === "product");
    expect(card).toMatchObject({ product_id: "P1", name: "Widget", content: "Product Shared: Widget" });
  });

  it("batches multiple products into a single combined card", async () => {
    const utils = await renderChat();
    await selectConversation(utils, 7);
    await act(async () => {
      setNavigatorOnline(true);
      window.dispatchEvent(new Event("online"));
    });
    FakeWebSocket.last.simulateOpen();
    await act(async () => {});

    await act(async () => {
      utils.result.current.handleSendProductCards([
        { product_id: "P1", name: "Widget", unit_price: 10, sku_code: "SKU-P1" } as never,
        { product_id: "P2", name: "Gadget", unit_price: 20, sku_code: "SKU-P2" } as never,
      ]);
    });

    const sent = FakeWebSocket.last.sent.map((raw) => JSON.parse(raw));
    const productCards = sent.filter((p) => p.type === "product");
    expect(productCards.length).toBe(1);
    expect(productCards[0].products.map((p: { name: string }) => p.name)).toEqual(["Widget", "Gadget"]);
  });
});

describe("CS4 draft + scroll caches", () => {
  it("stores per-conversation drafts and scroll positions in refs", async () => {
    const utils = await renderChat();
    act(() => {
      utils.result.current.setDraft(7, "partial text");
      utils.result.current.setScrollPosition(7, 4242);
    });
    expect(utils.result.current.draftsCache.current[7]).toBe("partial text");
    expect(utils.result.current.scrollPositionCache.current[7]).toBe(4242);
  });
});

describe("CS5 local delete", () => {
  it("removes a message from state without any API call", async () => {
    const utils = await renderChat();
    await selectConversation(utils, 7);
    expect(utils.result.current.messages.map((m) => m.id)).toContain(11);

    act(() => {
      utils.result.current.handleDeleteMessageLocal(11);
    });
    expect(utils.result.current.messages.map((m) => m.id)).not.toContain(11);
  });
});

describe("CS6 conversation quotations loader", () => {
  it("loads quotations for a conversation and degrades to [] on failure", async () => {
    server.use(
      http.get("*/chat/conversations/:convId/quotations", ({ params }) => {
        if (Number(params.convId) === 9) {
          return HttpResponse.json([{ id: 3, status: "sent" }]);
        }
        return HttpResponse.error();
      })
    );
    const utils = await renderChat();

    await act(async () => {
      await utils.result.current.loadConversationQuotations(9);
    });
    expect(utils.result.current.conversationQuotations).toEqual([{ id: 3, status: "sent" }]);

    await act(async () => {
      await utils.result.current.loadConversationQuotations(13);
    });
    expect(utils.result.current.conversationQuotations).toEqual([]);
  });
});

describe("CS7 quotation payloads in messages sync negotiation data", () => {
  it("fetches quotation + negotiations for quoted messages via ref setters", async () => {
    let quoteFetches = 0;
    server.use(
      http.get("*/quotations/42", () => {
        quoteFetches++;
        return HttpResponse.json({ id: 42, status: "accepted", total_value: 500 });
      }),
      http.get("*/quotations/42/negotiations", () => HttpResponse.json([{ id: 1 }]))
    );
    const utils = await renderChat();
    await selectConversation(utils, 7);

    const quotedMessage = {
      id: 12,
      conversation_id: 7,
      sender_id: 55,
      message_type: "quotation_update",
      content: JSON.stringify({ quotation_id: 42 }),
      created_at: "2026-01-02T08:30:00Z",
    };
    await act(async () => {
      utils.result.current.setMessages((prev) => [...prev, quotedMessage as never]);
    });
    await act(async () => {});

    expect(quoteFetches).toBeGreaterThanOrEqual(1);
    expect(utils.deps.setOffersByQuotationRef.current).toHaveBeenCalled();
    expect(utils.deps.setQuotationsRef.current).toHaveBeenCalled();
    void (null as unknown as Quotation);
    void (null as unknown as QuoteLine[]);
  });
});
