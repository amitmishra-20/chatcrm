import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from "react";
import { apiRequest } from "@/lib/api";
import { parseError, notifyError, notifyInfo, notifyWarning } from "@/lib/helpers";
import * as db from "@/utils/db";
import type {
  ChatSearchUser,
  Conversation,
  MainTab,
  Message,
  NotificationItem,
  Offer,
  Product,
  Quotation,
  QuoteLine,
  Role,
  User,
} from "@/types";
import type { ToastNotificationItem } from "@/components/features/shell/InAppNotificationToast";
import { useWebSocket } from "./useWebSocket";
import {
  useChatStore,
  messageCache,
  scrollPositionCache,
  draftsCache,
} from "@/stores/chatStore";
import { useOfflineQueue } from "./useOfflineQueue";
import { useChatSearch } from "./useChatSearch";

type UseChatDeps = {
  token: string;
  role: Role;
  currentUser: User | null;
  activeTabRef: MutableRefObject<MainTab>;
  setError: Dispatch<SetStateAction<string>>;
  setConversationsSidebarOpen: Dispatch<SetStateAction<boolean>>;
  authedLoadRef: MutableRefObject<() => Promise<void>>;
  triggerNotificationToast: (item: ToastNotificationItem) => void;
  updateNotifications: (notifications: NotificationItem[]) => void;
  notifyBrowserRef: MutableRefObject<(title: string, body: string) => void>;
  setQuotationsRef: MutableRefObject<Dispatch<SetStateAction<Quotation[]>>>;
  setOffersByQuotationRef: MutableRefObject<
    Dispatch<SetStateAction<Record<number, Offer[]>>>
  >;
  setChatQuoteLinesRef: MutableRefObject<Dispatch<SetStateAction<QuoteLine[]>>>;
  setChatQuoteValidityRef: MutableRefObject<Dispatch<SetStateAction<string>>>;
  setChatQuoteDiscountRef: MutableRefObject<Dispatch<SetStateAction<number>>>;
  setChatQuoteShippingRef: MutableRefObject<Dispatch<SetStateAction<number>>>;
};

export function useChat(deps: UseChatDeps) {
  const {
    token,
    currentUser,
    activeTabRef,
    setError,
    setConversationsSidebarOpen,
    authedLoadRef,
    triggerNotificationToast,
    updateNotifications,
    notifyBrowserRef,
    setQuotationsRef,
    setOffersByQuotationRef,
    setChatQuoteLinesRef,
    setChatQuoteValidityRef,
    setChatQuoteDiscountRef,
    setChatQuoteShippingRef,
  } = deps;

  // ── Core state (store-backed; caches are module singletons) ──
  const chatLoading = useChatStore((st) => st.chatLoading);
  const setChatLoading = useChatStore((st) => st.setChatLoading);
  const conversations = useChatStore((st) => st.conversations);
  const setConversations = useChatStore((st) => st.setConversations);
  const selectedConversation = useChatStore((st) => st.selectedConversation);
  const setSelectedConversation = useChatStore((st) => st.setSelectedConversation);
  const messages = useChatStore((st) => st.messages);
  const setMessages = useChatStore((st) => st.setMessages);
  const socket = useChatStore((st) => st.socket);
  const setSocket = useChatStore((st) => st.setSocket);
  const chatListQuery = useChatStore((st) => st.chatListQuery);
  const setChatListQuery = useChatStore((st) => st.setChatListQuery);
  const chatPanelTab = useChatStore((st) => st.chatPanelTab);
  const setChatPanelTab = useChatStore((st) => st.setChatPanelTab);
  const chatQuery = useChatStore((st) => st.chatQuery);
  const setChatQuery = useChatStore((st) => st.setChatQuery);
  const [onlineUsers, setOnlineUsers] = useState<number[]>([]);
  const [conversationQuotations, setConversationQuotations] = useState<Quotation[]>([]);

  // ── Decomposed hooks ──
  const { isOnline, isSyncing, syncOutboxMessages } = useOfflineQueue({
    token,
    messages,
    setMessages,
  });

  const { activeRequestConvId } = useWebSocket({
    token,
    currentUser,
    selectedConversation,
    activeTabRef,
    setError,
    authedLoadRef,
    triggerNotificationToast,
    updateNotifications,
    notifyBrowserRef,
    conversations,
    setConversations,
    setMessages,
    setSocket,
    setOnlineUsers,
    setChatLoading,
    messageCache,
  });

  const {
    chatResults,
    setChatResults,
    searchDebounceRef,
    searchUsers,
    searchChatUsers,
    connectUser: rawConnectUser,
  } = useChatSearch({ token, currentUser, chatListQuery, chatQuery });

  const connectUser = (peer: ChatSearchUser) =>
    rawConnectUser(peer, setSelectedConversation, setConversationsSidebarOpen, authedLoadRef);

  // ── Message cache sync ──
  useEffect(() => {
    if (selectedConversation && messages.length > 0) {
      messageCache.current[selectedConversation] = messages;
    }
  }, [messages, selectedConversation]);

  // ── Conversation-level quotation loading ──
  const loadConversationQuotations = async (conversationId: number) => {
    try {
      const data = await apiRequest<Quotation[]>(
        `/chat/conversations/${conversationId}/quotations`,
        "GET",
        undefined,
        token,
      );
      setConversationQuotations(data);
    } catch {
      setConversationQuotations([]);
    }
  };

  // ── Extract quotation IDs from messages and fetch negotiation data ──
  useEffect(() => {
    if (!token || !messages.length) return;
    const quoteIds = new Set<number>();
    for (const msg of messages) {
      if (msg.message_type === "quotation" || msg.message_type === "quotation_update") {
        try {
          const content = typeof msg.content === "string" ? JSON.parse(msg.content) : msg.content;
          if (content && content.quotation_id) {
            quoteIds.add(Number(content.quotation_id));
          }
        } catch { }
      }
    }
    quoteIds.forEach((qId) => {
      apiRequest<Offer[]>(
        `/quotations/${qId}/negotiations`,
        "GET",
        undefined,
        token
      ).then((offers) => {
        setOffersByQuotationRef.current((prev) => {
          const existing = prev[qId] || [];
          if (JSON.stringify(existing) === JSON.stringify(offers)) return prev;
          return { ...prev, [qId]: offers };
        });
      }).catch(() => { });

      apiRequest<Quotation>(
        `/quotations/${qId}`,
        "GET",
        undefined,
        token
      ).then((qData) => {
        setQuotationsRef.current((prev) => {
          const idx = prev.findIndex((x) => x.id === qId);
          if (idx !== -1) {
            if (prev[idx].status === qData.status && prev[idx].total_value === qData.total_value) return prev;
            return prev.map((x) => x.id === qId ? qData : x);
          }
          return [qData, ...prev];
        });
      }).catch(() => { });
    });
  }, [messages, token]);

  // ── Reset quotation drafts on conversation switch ──
  useEffect(() => {
    const fallbackDate = new Date();
    fallbackDate.setDate(fallbackDate.getDate() + 7);
    setChatQuoteLinesRef.current([]);
    setChatQuoteValidityRef.current(fallbackDate.toISOString().split("T")[0]);
    setChatQuoteDiscountRef.current(0);
    setChatQuoteShippingRef.current(0);
  }, [selectedConversation]);

  // ── Message sending ──
  const handleSendMessage = async (content: string) => {
    if (!selectedConversation) return;

    db.saveOfflineMeta(`draft_${selectedConversation}`, "").catch(() => {});

    const tempId = `temp_${Date.now()}`;
    const pendingMsg = {
      id: tempId,
      conversation_id: selectedConversation,
      sender_id: currentUser?.id,
      receiver_id: null,
      content,
      message_type: "text",
      created_at: new Date().toISOString(),
      isSending: true,
    };

    const isSocketOpen = socket && socket.readyState === WebSocket.OPEN;
    if (!isOnline || !isSocketOpen) {
      setMessages((prev) => {
        const next = [...prev, pendingMsg];
        db.saveOfflineMessages(next, selectedConversation, token).catch(() => {});
        return next;
      });

      setConversations((prev) =>
        prev.map((c) =>
          c.conversation_id === selectedConversation
            ? {
                ...c,
                last_message_time: pendingMsg.created_at,
                last_message_content: pendingMsg.content,
                last_message_sender_id: pendingMsg.sender_id,
              }
            : c
        )
      );

      db.addToOutbox({
        temp_id: tempId,
        conversation_id: selectedConversation,
        content,
        timestamp: pendingMsg.created_at,
      }).catch(() => {});

      notifyInfo("Message queued offline");
      return;
    }

    setMessages((prev) => [...prev, pendingMsg]);

    try {
      socket.send(content);
    } catch (err) {
      console.error("Failed to send message via socket, queuing...", err);
      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, isSending: true } : m))
      );

      db.saveOfflineMessages([...messages, pendingMsg], selectedConversation, token).catch(() => {});

      setConversations((prev) =>
        prev.map((c) =>
          c.conversation_id === selectedConversation
            ? {
                ...c,
                last_message_time: pendingMsg.created_at,
                last_message_content: pendingMsg.content,
                last_message_sender_id: pendingMsg.sender_id,
              }
            : c
        )
      );

      db.addToOutbox({
        temp_id: tempId,
        conversation_id: selectedConversation,
        content,
        timestamp: pendingMsg.created_at,
      }).catch(() => {});
    }
  };

  const handleSendProductCard = (product: Product) => {
    const payload = {
      type: "product",
      content: `Product Shared: ${product.name}`,
      product_id: product.product_id,
      id: product.id,
      business_id: product.business_id ?? null,
      name: product.name,
      unit_price: product.unit_price,
      sku_code: product.sku_code,
      image_url: product.image_url,
      currency: product.currency,
    };
    handleSendMessage(JSON.stringify(payload));
  };

  const handleSendProductCards = (products: Product[]) => {
    const payload = {
      type: "product",
      content: `${products.map((p) => p.name).join(", ")} shared`,
      products: products.map((p) => ({
        product_id: p.product_id,
        id: p.id,
        business_id: p.business_id ?? null,
        name: p.name,
        unit_price: p.unit_price,
        sku_code: p.sku_code,
        image_url: p.image_url,
        currency: p.currency,
      })),
    };
    handleSendMessage(JSON.stringify(payload));
  };

  const handleDeleteMessageLocal = (msgId: number | string) => {
    setMessages((prev) => prev.filter((m) => m.id !== msgId));
  };

  const setDraft = (convId: number, text: string) => {
    draftsCache.current[convId] = text;
  };

  const setScrollPosition = (convId: number, scrollTop: number) => {
    scrollPositionCache.current[convId] = scrollTop;
  };

  return {
    chatLoading,
    conversations,
    setConversations,
    selectedConversation,
    setSelectedConversation,
    messages,
    setMessages,
    socket,
    setSocket,
    onlineUsers,
    setOnlineUsers,
    isOnline,
    isSyncing,
    conversationQuotations,
    setConversationQuotations,
    chatListQuery,
    setChatListQuery,
    chatPanelTab,
    setChatPanelTab,
    chatQuery,
    setChatQuery,
    chatResults,
    setChatResults,
    messageCache,
    scrollPositionCache,
    draftsCache,
    setDraft,
    setScrollPosition,
    searchDebounceRef,
    activeRequestConvId,
    syncOutboxMessages,
    searchUsers,
    searchChatUsers,
    connectUser,
    handleSendMessage,
    handleSendProductCard,
    handleSendProductCards,
    handleDeleteMessageLocal,
    loadConversationQuotations,
  };
}
