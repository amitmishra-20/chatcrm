"use client";

import { create } from "zustand";
import { useMemo } from "react";
import type { SetStateAction } from "react";
import type { Conversation, Message } from "@/types";


type ChatPanelTab = "all" | "unread" | "starred";

function apply<T>(prev: T, v: SetStateAction<T>): T {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return typeof v === "function" ? (v as any)(prev) : v;
}

interface ChatStoreState {
  chatLoading: boolean;
  conversations: Conversation[];
  selectedConversation: number | null;
  messages: Message[];
  socket: WebSocket | null;
  chatListQuery: string;
  chatPanelTab: ChatPanelTab;
  chatQuery: string;

  setChatLoading: (v: SetStateAction<boolean>) => void;
  setConversations: (v: SetStateAction<Conversation[]>) => void;
  setSelectedConversation: (v: SetStateAction<number | null>) => void;
  setMessages: (v: SetStateAction<Message[]>) => void;
  setSocket: (v: SetStateAction<WebSocket | null>) => void;
  setChatListQuery: (v: SetStateAction<string>) => void;
  setChatPanelTab: (v: SetStateAction<ChatPanelTab>) => void;
  setChatQuery: (v: SetStateAction<string>) => void;
}

export const useChatStore = create<ChatStoreState>()((set) => ({
  chatLoading: false,
  conversations: [],
  selectedConversation: null,
  messages: [],
  socket: null,
  chatListQuery: "",
  chatPanelTab: "all",
  chatQuery: "",

  setChatLoading: (v) => set((s) => ({ chatLoading: apply(s.chatLoading, v) })),
  setConversations: (v) => set((s) => ({ conversations: apply(s.conversations, v) })),
  setSelectedConversation: (v) => set((s) => ({ selectedConversation: apply(s.selectedConversation, v) })),
  setMessages: (v) => set((s) => ({ messages: apply(s.messages, v) })),
  setSocket: (v) => set((s) => ({ socket: apply(s.socket, v) })),
  setChatListQuery: (v) => set((s) => ({ chatListQuery: apply(s.chatListQuery, v) })),
  setChatPanelTab: (v) => set((s) => ({ chatPanelTab: apply(s.chatPanelTab, v) })),
  setChatQuery: (v) => set((s) => ({ chatQuery: apply(s.chatQuery, v) })),
}));

// Ref-shaped module singletons: existing `.current` usages keep working and
// tests can seed them directly. Never rendered, so outside store state.
export const messageCache: { current: Record<number, Message[]> } = { current: {} };
export const scrollPositionCache: { current: Record<number, number> } = { current: {} };
export const draftsCache: { current: Record<number, string> } = { current: {} };

// Derived slices previously memoized in AppProvider — now consumers subscribe
// without dragging the provider tree into re-renders.
export function useVisibleConversations() {
  const conversations = useChatStore((s) => s.conversations);
  const chatListQuery = useChatStore((s) => s.chatListQuery);
  const chatPanelTab = useChatStore((s) => s.chatPanelTab);
  return useMemo(() => {
    const base = conversations.filter((conversation) => {
      const query = chatListQuery.trim().toLowerCase();
      if (!query) return true;
      return (
        conversation.peer_name.toLowerCase().includes(query) ||
        (conversation.peer_user_id || "").toLowerCase().includes(query)
      );
    });
    base.sort((a, b) => {
      const timeA = a.last_message_time ? new Date(a.last_message_time).getTime() : 0;
      const timeB = b.last_message_time ? new Date(b.last_message_time).getTime() : 0;
      return timeB - timeA;
    });
    if (chatPanelTab === "unread")
      return base.slice(0, Math.max(1, Math.ceil(base.length / 3)));
    if (chatPanelTab === "starred")
      return base.slice(0, Math.max(1, Math.ceil(base.length / 4)));
    return base;
  }, [conversations, chatListQuery, chatPanelTab]);
}

export function useSelectedConversationMeta(): Conversation | null {
  const conversations = useChatStore((s) => s.conversations);
  const selectedConversation = useChatStore((s) => s.selectedConversation);
  return useMemo(
    () =>
      conversations.find((c) => c.conversation_id === selectedConversation) ||
      null,
    [conversations, selectedConversation],
  );
}

export function __resetChatStoreForTest() {
  useChatStore.setState({
    chatLoading: false,
    conversations: [],
    selectedConversation: null,
    messages: [],
    socket: null,
    chatListQuery: "",
    chatPanelTab: "all",
    chatQuery: "",
  });
  messageCache.current = {};
  scrollPositionCache.current = {};
  draftsCache.current = {};
}
