import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { useOfflineQueue } from "./useOfflineQueue";
import * as db from "@/utils/db";
import { server } from "@/test/mocks/server";
import type { Message } from "@/types";

type SetMessagesFn = (action: Message[] | ((prev: Message[]) => Message[])) => void;

function makeSetMessages(seed?: Message[]) {
  let messages: Message[] = seed ? [...seed] : [];
  const setMessages = vi.fn((action: Message[] | ((prev: Message[]) => Message[])) => {
    messages = typeof action === "function" ? action(messages) : action;
  }) as SetMessagesFn;
  return { setMessages, getMessages: () => messages };
}

function setNavigatorOnline(value: boolean) {
  Object.defineProperty(window.navigator, "onLine", {
    value,
    configurable: true,
  });
}

const outboxItem = (tempId: string, conv = 5) => ({
  temp_id: tempId,
  conversation_id: conv,
  content: `hello-${tempId}`,
  timestamp: "2026-01-01T00:00:00Z",
});

// Mount OFFLINE so the mount-time auto-drain never races the test; each test
// drives syncOutboxMessages() explicitly. OF6 flips connectivity itself.
async function renderQueue(token = "tok", seed?: Message[]) {
  setNavigatorOnline(false);
  const { setMessages, getMessages } = makeSetMessages(seed);
  const utils = renderHook(() => useOfflineQueue({ token, messages: [], setMessages }));
  await act(async () => {});
  return { ...utils, setMessages, getMessages };
}

beforeEach(async () => {
  setNavigatorOnline(false);
  await db.clearAllOfflineCache();
  server.use(
    http.post("*/chat/messages/:convId", async ({ request }) => {
      const body = (await request.json()) as { content: string };
      return HttpResponse.json({
        id: `srv-${body.content}`,
        conversation_id: 5,
        sender_id: 1,
        message_type: "text",
        content: body.content,
        created_at: "2026-01-02T00:00:00Z",
      });
    })
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  setNavigatorOnline(true);
});

describe("OF1 sync sends queued message and replaces optimistic entry", () => {
  it("POSTs the outbox item, removes it and swaps temp->server message", async () => {
    await db.addToOutbox(outboxItem("t1"));
    const { result, getMessages } = await renderQueue("tok", [
      { id: "t1", conversation_id: 5, content: "hello-t1", message_type: "text", created_at: "x", isSending: true },
    ]);

    await act(async () => {
      await result.current.syncOutboxMessages();
    });

    expect(await db.getOutbox()).toEqual([]);
    const messages = getMessages();
    expect(messages).toHaveLength(1);
    expect(messages[0].id).toBe("srv-hello-t1");
    expect(result.current.isSyncing).toBe(false);
  });
});

describe("OF2 conversation deleted -> drop silently", () => {
  it("removes the item without retry bookkeeping when API says not found", async () => {
    await db.addToOutbox(outboxItem("gone"));
    server.use(
      http.post("*/chat/messages/:convId", () =>
        HttpResponse.json({ detail: "Conversation not found" }, { status: 404 })
      )
    );
    const { result } = await renderQueue();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await act(async () => {
      await result.current.syncOutboxMessages();
    });

    expect(await db.getOutbox()).toEqual([]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("deleted conversation"));
  });
});

describe("OF3 transient failure increments attempts", () => {
  it("keeps the queued item with attempts+1 on generic errors", async () => {
    await db.addToOutbox(outboxItem("retry-me"));
    server.use(
      http.post("*/chat/messages/:convId", () =>
        HttpResponse.json({ detail: "server exploded" }, { status: 500 })
      )
    );
    const { result } = await renderQueue();
    vi.spyOn(console, "error").mockImplementation(() => {});

    await act(async () => {
      await result.current.syncOutboxMessages();
    });

    const outbox = await db.getOutbox();
    expect(outbox).toHaveLength(1);
    expect(outbox[0].attempts).toBe(1);
  });
});

describe("OF4 max attempts drops the item", () => {
  it("deletes an item that already failed MAX times", async () => {
    await db.addToOutbox({ ...outboxItem("dead"), attempts: 4 });
    server.use(
      http.post("*/chat/messages/:convId", () =>
        HttpResponse.json({ detail: "still broken" }, { status: 500 })
      )
    );
    const { result } = await renderQueue();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await act(async () => {
      await result.current.syncOutboxMessages();
    });

    expect(await db.getOutbox()).toEqual([]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("dropped after 5"));
  });
});

describe("OF5 auth failure pauses the whole loop", () => {
  it("stops before touching remaining items on auth errors", async () => {
    await db.addToOutbox(outboxItem("first"));
    await db.addToOutbox(outboxItem("second"));
    let posts = 0;
    server.use(
      http.post("*/chat/messages/:convId", () => {
        posts++;
        return HttpResponse.json({ detail: "Not authenticated" }, { status: 401 });
      })
    );
    const { result } = await renderQueue();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await act(async () => {
      await result.current.syncOutboxMessages();
    });

    expect(posts).toBe(1);
    const outbox = await db.getOutbox();
    // Both stay queued: "first" got attempts+1 and the loop broke before "second"
    expect(outbox.map((o) => o.temp_id)).toEqual(["first", "second"]);
    expect(outbox[0].attempts).toBe(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("paused"));
  });
});

describe("OF6 connectivity events", () => {
  it("isOnline tracks online/offline window events", async () => {
    const { result } = await renderQueue();

    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(result.current.isOnline).toBe(false);

    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(result.current.isOnline).toBe(true);
  });

  it("drains the queue automatically when coming back online", async () => {
    await db.addToOutbox(outboxItem("back-online"));
    const { result } = await renderQueue();

    setNavigatorOnline(true);
    await act(async () => {
      window.dispatchEvent(new Event("online"));
    });
    // Drain is fire-and-forget inside the handler; poll until it lands
    const deadline = Date.now() + 3000;
    while ((await db.getOutbox()).length > 0 && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 20));
    }

    expect(await db.getOutbox()).toEqual([]);
    expect(result.current.isSyncing).toBe(false);
    expect(result.current.isOnline).toBe(true);
  });
});
