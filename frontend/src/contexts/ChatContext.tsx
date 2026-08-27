"use client";

import { createContext, useContext, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import type { ChatSearchUser, Conversation, MainTab, Message, Product } from "@/types";

export interface ChatContextValue {
  conversations: Conversation[];
  setConversations: Dispatch<SetStateAction<Conversation[]>>;
  selectedConversation: number | null;
  setSelectedConversation: Dispatch<SetStateAction<number | null>>;
  selectedConversationMeta: Conversation | null;
  visibleConversations: Conversation[];
  conversationsSidebarOpen: boolean;
  setConversationsSidebarOpen: Dispatch<SetStateAction<boolean>>;

  messages: Message[];
  setMessages: Dispatch<SetStateAction<Message[]>>;
  socket: WebSocket | null;
  onlineUsers: number[];
  isOnline: boolean;
  isSyncing: boolean;
  chatLoading: boolean;

  chatListQuery: string;
  setChatListQuery: Dispatch<SetStateAction<string>>;
  chatQuery: string;
  setChatQuery: Dispatch<SetStateAction<string>>;
  chatResults: ChatSearchUser[];
  setChatResults: Dispatch<SetStateAction<ChatSearchUser[]>>;
  searchDebounceRef: MutableRefObject<NodeJS.Timeout | null>;
  searchChatUsers: (customQuery?: string, showToast?: boolean) => Promise<void>;
  connectUser: (peer: ChatSearchUser) => Promise<void>;

  preloadMessages: (conversations: Conversation[]) => void;
  handleSendMessage: (content: string) => void;
  handleSendProductCard: (product: Product) => void;
  handleDeleteMessageLocal: (id: number | string) => void;

  draftsCache: MutableRefObject<Record<number, string>>;
  scrollPositionCache: MutableRefObject<Record<number, number>>;
  setDraft: (convId: number, text: string) => void;
  setScrollPosition: (convId: number, scrollTop: number) => void;
}

export const ChatContext = createContext<ChatContextValue | null>(null);

export function useChatContext(): ChatContextValue {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChatContext must be used within ChatProvider");
  return ctx;
}
