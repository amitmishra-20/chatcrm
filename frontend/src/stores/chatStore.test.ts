import { describe, it, expect } from "vitest";
import { renderHook } from "@testing-library/react";
import { useChatStore, useVisibleConversations, useSelectedConversationMeta, __resetChatStoreForTest } from "./chatStore";
import type { Conversation, Message } from "@/types";

const conv = (over: Partial<Conversation> = {}): Conversation => ({
  conversation_id: 1,
  peer_id: 2,
  peer_name: "Alice",
  peer_role: "customer",
  last_message_time: "2026-01-02T08:00:00Z",
  last_message_content: "hi",
  unread_count: 0,
  ...over,
});

describe("useVisibleConversations", () => {
  it("returns all conversations sorted newest-first", () => {
    useChatStore.setState({
      conversations: [
        conv({ conversation_id: 1, last_message_time: "2026-01-01T00:00:00Z" }),
        conv({ conversation_id: 2, last_message_time: "2026-01-03T00:00:00Z" }),
        conv({ conversation_id: 3, last_message_time: "2026-01-02T00:00:00Z" }),
      ],
      chatListQuery: "",
      chatPanelTab: "all",
    });
    const { result } = renderHook(() => useVisibleConversations());
    expect(result.current.map((c) => c.conversation_id)).toEqual([2, 3, 1]);
  });

  it("filters case-insensitively by peer name", () => {
    useChatStore.setState({
      conversations: [conv({ peer_name: "Alpha Co" }), conv({ peer_name: "Beta Ltd" })],
      chatListQuery: "ALPHA",
      chatPanelTab: "all",
    });
    const { result } = renderHook(() => useVisibleConversations());
    expect(result.current.map((c) => c.peer_name)).toEqual(["Alpha Co"]);
  });

  it("also matches on peer_user_id", () => {
    useChatStore.setState({
      conversations: [conv({ peer_user_id: "acme_1" }), conv({ peer_name: "Beta" })],
      chatListQuery: "acme",
      chatPanelTab: "all",
    });
    const { result } = renderHook(() => useVisibleConversations());
    expect(result.current).toHaveLength(1);
  });

  it("slices unread tab to ceil(len/3) but never zero", () => {
    useChatStore.setState({
      conversations: [conv({ conversation_id: 1 }), conv({ conversation_id: 2 })],
      chatListQuery: "",
      chatPanelTab: "unread",
    });
    const { result } = renderHook(() => useVisibleConversations());
    expect(result.current).toHaveLength(1);
  });

  it("slices starred tab to ceil(len/4)", () => {
    useChatStore.setState({
      conversations: [conv({ conversation_id: 1 }), conv({ conversation_id: 2 })],
      chatListQuery: "",
      chatPanelTab: "starred",
    });
    const { result } = renderHook(() => useVisibleConversations());
    expect(result.current).toHaveLength(1);
  });

  it("re-computes when the list query changes", () => {
    useChatStore.setState({
      conversations: [conv({ peer_name: "Alice" }), conv({ peer_name: "Bob" })],
      chatListQuery: "",
      chatPanelTab: "all",
    });
    const { result, rerender } = renderHook(() => useVisibleConversations());
    expect(result.current).toHaveLength(2);
    useChatStore.setState({ chatListQuery: "bob" });
    rerender();
    expect(result.current.map((c) => c.peer_name)).toEqual(["Bob"]);
  });
});

describe("useSelectedConversationMeta", () => {
  it("returns the selected conversation or null", () => {
    useChatStore.setState({ conversations: [conv({ conversation_id: 7, peer_name: "Sam" })], selectedConversation: 7 });
    const { result } = renderHook(() => useSelectedConversationMeta());
    expect(result.current?.peer_name).toBe("Sam");

    useChatStore.setState({ selectedConversation: 999 });
    const missing = renderHook(() => useSelectedConversationMeta());
    expect(missing.result.current).toBeNull();
  });
});

describe("__resetChatStoreForTest", () => {
  it("clears state and ref-backed caches", () => {
    useChatStore.setState({ conversations: [conv()], messages: [{ id: 1 } as Message], chatListQuery: "x" });
    __resetChatStoreForTest();
    const s = useChatStore.getState();
    expect(s.conversations).toEqual([]);
    expect(s.messages).toEqual([]);
    expect(s.chatListQuery).toBe("");
  });
});