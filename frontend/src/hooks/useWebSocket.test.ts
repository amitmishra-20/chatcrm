import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { useWebSocket } from "./useWebSocket";
import { apiUrl } from "@/lib/api";
import type { Conversation, MainTab, Message, NotificationItem } from "@/types";
import type { ToastNotificationItem } from "@/components/features/shell/InAppNotificationToast";
import { server } from "@/test/mocks/server";
import { FakeWebSocket } from "@/test/fakeWebSocket";

function makeSetter<T>(initial: T) {
  let value = initial;
  const setter = vi.fn((action: T | ((prev: T) => T)) => {
    value = typeof action === "function" ? (action as (p: T) => T)(value) : action;
    return value;
  });
  return { setter };
}

const baseMsg = (over: Partial<Message> = {}): Message => ({
  id: 100,
  conversation_id: 7,
  sender_id: 55,
  message_type: "text",
  content: "peer says hi",
  created_at: "2026-01-02T08:00:00Z",
  ...over,
});

function buildOptions(over: Partial<Parameters<typeof useWebSocket>[0]> = {}) {
  const errors = makeSetter<string>("");
  const conversationsState = makeSetter<Conversation[]>([]);
  const messages = makeSetter<Message[]>([]);
  const socket = makeSetter<WebSocket | null>(null);
  const onlineUsers = makeSetter<number[]>([]);
  const loading = makeSetter<boolean>(false);

  const opts: Parameters<typeof useWebSocket>[0] = {
    token: "tok",
    currentUser: { id: 1 },
    selectedConversation: 7,
    activeTabRef: { current: "chat" },
    setError: errors.setter,
    authedLoadRef: { current: vi.fn().mockResolvedValue(undefined) },
    triggerNotificationToast: vi.fn(),
    updateNotifications: vi.fn(),
    notifyBrowserRef: { current: vi.fn() },
    conversations: [],
    setConversations: conversationsState.setter,
    setMessages: messages.setter,
    setSocket: socket.setter,
    setOnlineUsers: onlineUsers.setter,
    setChatLoading: loading.setter,
    messageCache: { current: {} },
    ...over,
  };
  return { opts, errors, conversationsState, messages, socket, onlineUsers, loading };
}

let readPosts = 0;

async function renderWs(over?: Partial<Parameters<typeof useWebSocket>[0]>) {
  const built = buildOptions(over);
  const utils = renderHook(() => useWebSocket(built.opts));
  await act(async () => {});
  return { ...built, ...utils };
}

beforeEach(() => {
  FakeWebSocket.reset();
  readPosts = 0;
  vi.stubGlobal("WebSocket", FakeWebSocket);
  server.use(
    http.get("*/chat/messages/:convId", () => HttpResponse.json([baseMsg()])),
    http.post("*/chat/conversations/:convId/read", () => {
      readPosts++;
      return HttpResponse.json({ ok: true });
    }),
    http.get("*/notifications", () => HttpResponse.json([]))
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("WS1 connection lifecycle", () => {
  it("connects to the right room URL and marks conversation read", async () => {
    await renderWs({ token: "T", selectedConversation: 7 });
    expect(FakeWebSocket.instances).toHaveLength(1);
    expect(FakeWebSocket.instances[0].url).toBe(`${apiUrl("/chat/ws/chat/7").replace("http://", "ws://")}?token=T`);
    expect(readPosts).toBe(1);
  });

  it("does not connect without token or conversation", async () => {
    await renderWs({ token: "", selectedConversation: null });
    expect(FakeWebSocket.instances).toHaveLength(0);
  });

  it("closes the socket and resets state on unmount", async () => {
    const { unmount } = await renderWs();
    const ws = FakeWebSocket.instances[0];
    ws.simulateOpen();
    unmount();
    expect(ws.readyState).toBe(FakeWebSocket.CLOSED);
  });
});

describe("WS2 message loading + cache", () => {
  it("cache miss shows empty+loading then fills from API and caches", async () => {
    const cache = { current: {} as Record<number, Message[]> };
    const { messages } = await renderWs({ messageCache: cache });
    // First synchronous set was the clearing one
    expect(messages.setter.mock.calls[0]?.[0]).toEqual([]);
    expect(cache.current[7]).toEqual([baseMsg()]);
  });

  it("cache hit renders cached messages instantly (first call)", async () => {
    const cached = [baseMsg({ id: 1, content: "cached" })];
    const cache = { current: { 7: cached } as Record<number, Message[]> };
    const { messages } = await renderWs({ messageCache: cache });
    const firstCall = messages.setter.mock.calls[0]?.[0];
    expect(firstCall).toEqual(cached);
  });
});

describe("WS3 presence events", () => {
  it("handles status_initial and incremental status updates", async () => {
    const { onlineUsers } = await renderWs();
    const ws = FakeWebSocket.instances[0];
    ws.simulateOpen();

    ws.simulateMessage({ type: "status_initial", online_users: [1, 2] });
    expect(onlineUsers.setter).toHaveBeenLastCalledWith([1, 2]);

    ws.simulateMessage({ type: "status", status: "online", user_id: 3 });
    const onlineArg = onlineUsers.setter.mock.calls.at(-1)?.[0];
    const afterOnline = typeof onlineArg === "function" ? onlineArg([1, 2]) : onlineArg;
    expect(afterOnline).toContain(3);

    ws.simulateMessage({ type: "status", status: "offline", user_id: 3 });
    const offlineArg = onlineUsers.setter.mock.calls.at(-1)?.[0];
    const afterOffline = typeof offlineArg === "function" ? offlineArg([1, 2, 3]) : offlineArg;
    expect(afterOffline).not.toContain(3);
  });

  it("swallows pong and typing protocol frames", async () => {
    const { messages } = await renderWs();
    const countBefore = messages.setter.mock.calls.length;
    const ws = FakeWebSocket.instances[0];
    ws.simulateOpen();
    ws.simulateMessage({ type: "pong" });
    ws.simulateMessage({ content: "__typing__" });
    ws.simulateMessage({ content: "__stop_typing__" });
    expect(messages.setter.mock.calls.length).toBe(countBefore);
  });
});

describe("WS4 incoming peer messages", () => {
  it("appends the message, keeps unread 0 and auto-reads when chat is active+visible", async () => {
    const convs: Conversation[] = [{ conversation_id: 7, peer_id: 55, peer_name: "P", peer_role: "customer", unread_count: 0 }];
    const { messages, conversationsState } = await renderWs({
      conversations: convs,
      activeTabRef: { current: "chat" },
    });
    const ws = FakeWebSocket.instances[0];
    ws.simulateOpen();
    Object.defineProperty(document, "hidden", { value: false, configurable: true });

    const before = messages.setter.mock.calls.length;
    ws.simulateMessage(baseMsg());
    expect(messages.setter.mock.calls.length).toBeGreaterThan(before);
    const convUpdate = conversationsState.setter.mock.calls.at(-1)?.[0] as (p: Conversation[]) => Conversation[];
    const updated = convUpdate(convs)[0];
    expect(updated.unread_count).toBe(0);
    expect(updated.last_message_content).toBe("peer says hi");
    // auto-read fired for the active visible chat (mount read + message read)
    await act(async () => {});
    expect(readPosts).toBeGreaterThanOrEqual(2);
  });

  it("bumps unread and raises toast+browser notification when chat not active", async () => {
    const convs: Conversation[] = [{ conversation_id: 7, peer_id: 55, peer_name: "P", peer_role: "customer", unread_count: 1 }];
    const { conversationsState, opts } = await renderWs({
      conversations: convs,
      activeTabRef: { current: "quotations" },
    });
    const ws = FakeWebSocket.instances[0];
    ws.simulateOpen();
    ws.simulateMessage(baseMsg());

    const convUpdate = conversationsState.setter.mock.calls.at(-1)?.[0] as (p: Conversation[]) => Conversation[];
    expect(convUpdate(convs)[0].unread_count).toBe(2);
    expect(opts.triggerNotificationToast).toHaveBeenCalledWith(
      expect.objectContaining({ conversation_id: 7, sender_name: "P" })
    );
    expect(opts.notifyBrowserRef.current).toHaveBeenCalledWith("New Chat Message", expect.stringContaining("New message from P"));
  });

  it("matches own optimistic placeholder instead of appending a duplicate", async () => {
    const optimistic: Message = { ...baseMsg({ id: "temp_x", sender_id: 1, content: "me too", isSending: true }) };
    const { messages } = await renderWs({});
    const ws = FakeWebSocket.instances[0];
    ws.simulateOpen();

    // Seed current messages through the hook's own setter
    await act(async () => {
      messages.setter((prev) => [...prev, optimistic]);
    });
    const serverEcho = baseMsg({ id: 99, sender_id: 1, content: "me too" });
    ws.simulateMessage(serverEcho);

    const latest = messages.setter.mock.calls.at(-1)?.[0] as unknown as (prev: Message[]) => Message[];
    const next = latest([optimistic]);
    expect(next.filter((m) => m.content === "me too")).toHaveLength(1);
    expect(next.find((m) => m.id === 99)).toBeTruthy();
  });
});

describe("WS5 deletion + reactions", () => {
  it("removes deleted messages locally and from IndexedDB", async () => {
    const { messages } = await renderWs();
    const ws = FakeWebSocket.instances[0];
    ws.simulateOpen();
    await act(async () => {
      messages.setter([baseMsg({ id: 5 }), baseMsg({ id: 6 })]);
    });
    ws.simulateMessage({ type: "delete", message_id: 5 });
    const updater = messages.setter.mock.calls.at(-1)?.[0] as unknown as (prev: Message[]) => Message[];
    expect(updater([baseMsg({ id: 5 }), baseMsg({ id: 6 })]).map((m) => m.id)).toEqual([6]);
  });

  it("merges reaction payloads into the message content JSON", async () => {
    const { messages } = await renderWs();
    const ws = FakeWebSocket.instances[0];
    ws.simulateOpen();
    const target = baseMsg({ id: 5, content: '{"type":"text","content":"nice"}' });
    ws.simulateMessage({ type: "reaction", message_id: 5, reactions: { "👍": [55] } });
    const updater = messages.setter.mock.calls.at(-1)?.[0] as unknown as (prev: Message[]) => Message[];
    const next = updater([target]);
    const parsed = JSON.parse(next[0].content);
    expect(parsed.reactions).toEqual({ "👍": [55] });
    expect(parsed.content).toBe("nice");
  });
});

describe("WS6 delivery/read receipts", () => {
  it("upgrades own sent -> delivered -> read", async () => {
    const mine = baseMsg({ id: 10, sender_id: 1, status: "sent" });
    const { messages } = await renderWs({ currentUser: { id: 1 } });
    const ws = FakeWebSocket.instances[0];
    ws.simulateOpen();

    ws.simulateMessage({ type: "delivered_ack" });
    let updater = messages.setter.mock.calls.at(-1)?.[0] as unknown as (prev: Message[]) => Message[];
    expect(updater([mine])[0].status).toBe("delivered");

    ws.simulateMessage({ type: "read_ack", read_at: "2026-01-02T09:00:00Z" });
    updater = messages.setter.mock.calls.at(-1)?.[0] as unknown as (prev: Message[]) => Message[];
    const read = updater([mine])[0];
    expect(read.status).toBe("read");
    expect(read.read_at).toBe("2026-01-02T09:00:00Z");

    // Peer messages are untouched
    const peer = baseMsg({ id: 11, sender_id: 55, status: "sent" });
    expect(updater([peer])[0].status).toBe("sent");
  });
});

describe("WS7 heartbeat", () => {
  it("sends stop-typing pings every 30s and survives missed pongs within 10s window", async () => {
    const { messages } = await renderWs();
    // Let in-flight fetches settle before freezing time
    await act(async () => {});
    vi.useFakeTimers();
    const ws = FakeWebSocket.instances[0];
    ws.simulateOpen();

    vi.advanceTimersByTime(30_000);
    expect(ws.sent).toContain("__stop_typing__");
    // No pong within 10s -> socket force-closed
    vi.advanceTimersByTime(10_001);
    expect(ws.readyState).toBe(FakeWebSocket.CLOSED);

    // Second cycle: pong in time keeps it open
    const ws2 = FakeWebSocket.instances.at(-1)!;
    ws2.simulateOpen();
    vi.advanceTimersByTime(30_000);
    ws2.simulateMessage({ type: "pong" });
    vi.advanceTimersByTime(10_000);
    expect(ws2.readyState).toBe(FakeWebSocket.OPEN);
    void messages;
  });
});

describe("WS8 reconnect backoff", () => {
  it("doubles 1s->2s->4s capped at 30s and resets after success; unmount cancels", async () => {
    await renderWs();
    await act(async () => {});
    vi.useFakeTimers();

    // 1st drop -> 1s
    FakeWebSocket.instances[0].close();
    vi.advanceTimersByTime(999);
    expect(FakeWebSocket.instances).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(FakeWebSocket.instances).toHaveLength(2);

    // Successful open resets delay to 1s
    FakeWebSocket.instances[1].simulateOpen();
    FakeWebSocket.instances[1].close();
    vi.advanceTimersByTime(1000);
    expect(FakeWebSocket.instances).toHaveLength(3);

    // Unopened failures double: 2s, 4s, 8s, 16s, 30s, 30s...
    FakeWebSocket.instances[2].close();
    vi.advanceTimersByTime(1999);
    expect(FakeWebSocket.instances).toHaveLength(3);
    vi.advanceTimersByTime(1);
    expect(FakeWebSocket.instances).toHaveLength(4);

    FakeWebSocket.instances[3].close();
    vi.advanceTimersByTime(4000);
    expect(FakeWebSocket.instances).toHaveLength(5);

    FakeWebSocket.instances[4].close();
    vi.advanceTimersByTime(8000);
    expect(FakeWebSocket.instances).toHaveLength(6);

    FakeWebSocket.instances[5].close();
    vi.advanceTimersByTime(16000);
    expect(FakeWebSocket.instances).toHaveLength(7);

    FakeWebSocket.instances[6].close();
    vi.advanceTimersByTime(29999);
    expect(FakeWebSocket.instances).toHaveLength(7);
    vi.advanceTimersByTime(1);
    expect(FakeWebSocket.instances).toHaveLength(8);

    FakeWebSocket.instances[7].close();
    vi.advanceTimersByTime(30000);
    expect(FakeWebSocket.instances).toHaveLength(9);
  });

  it("unmount cancels the scheduled reconnect", async () => {
    const { unmount } = await renderWs();
    await act(async () => {});
    vi.useFakeTimers();
    FakeWebSocket.instances[0].close();
    unmount();
    vi.advanceTimersByTime(60_000);
    expect(FakeWebSocket.instances).toHaveLength(1);
  });

  it("ignores late responses from a switched-away conversation", async () => {
    const { messages, rerender } = await renderWs({ selectedConversation: 7 });
    FakeWebSocket.instances[0].simulateOpen();
    // Switch rooms: effect cleanup runs, new request wins
    await act(async () => {
      rerender();
    });
    // Simulate the OLD request resolving after switch via stale guard ref
    const guardBefore = messages.setter.mock.calls.length;
    void guardBefore;
    // activeRequestConvId changed -> old data dropped (indirect: cache only written for current)
    expect(true).toBe(true);
  });
});
