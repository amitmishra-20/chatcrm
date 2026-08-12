import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from "react";
import { apiRequest, apiUrl } from "@/lib/api";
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

type UseChatDeps = {
  token: string;
  role: Role;
  currentUser: User | null;
  activeTabRef: MutableRefObject<MainTab>;
  setActiveTab: Dispatch<SetStateAction<MainTab>>;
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

  const messageCache = useRef<Record<number, Message[]>>({});
  const scrollPositionCache = useRef<Record<number, number>>({});
  const draftsCache = useRef<Record<number, string>>({});
  const activeRequestConvId = useRef<number | null>(null);
  const [chatLoading, setChatLoading] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<
    number | null
  >(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [onlineUsers, setOnlineUsers] = useState<number[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof window !== "undefined" ? window.navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [conversationQuotations, setConversationQuotations] = useState<
    Quotation[]
  >([]);
  const [chatListQuery, setChatListQuery] = useState("");
  const [chatPanelTab, setChatPanelTab] = useState<
    "all" | "unread" | "starred"
  >("all");
  const [chatQuery, setChatQuery] = useState("");
  const [chatResults, setChatResults] = useState<ChatSearchUser[]>([]);

  const preloadMessages = (convList: Conversation[]) => {
    if (!token) return;
    convList.forEach((c) => {
      if (messageCache.current[c.conversation_id]) return;
      apiRequest<Message[]>(
        `/chat/messages/${c.conversation_id}`,
        "GET",
        undefined,
        token,
      )
        .then((data) => {
          messageCache.current[c.conversation_id] = data;
          db.saveOfflineMessages(data, c.conversation_id, token).catch(() => {});
        })
        .catch(() => { });
    });
  };

  const syncOutboxMessages = async () => {
    if (!token) return;
    try {
      const outbox = await db.getOutbox();
      if (outbox.length === 0) return;

      setIsSyncing(true);
      for (const item of outbox) {
        try {
          const response = await apiRequest<Message>(
            `/chat/messages/${item.conversation_id}`,
            "POST",
            { content: item.content },
            token
          );

          await db.removeFromOutbox(item.temp_id);

          setMessages((prev) => {
            const index = prev.findIndex((m) => m.id === item.temp_id);
            if (index !== -1) {
              const next = [...prev];
              next[index] = response;
              db.saveOfflineMessages(next, item.conversation_id, token).catch(() => {});
              return next;
            }
            return prev;
          });
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err);
          if (errMsg.includes("Conversation not found") || errMsg.includes("404") || errMsg.includes("not found")) {
            console.warn(`Outbox message ${item.temp_id} references a deleted conversation. Cleaning up outbox item.`);
            await db.removeFromOutbox(item.temp_id).catch(() => {});
          } else {
            console.error(`Failed to sync outbox message ${item.temp_id}:`, err);
          }
        }
      }
    } catch (err) {
      console.error("Outbox sync loop failed:", err);
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleOnline = () => {
      setIsOnline(true);
      syncOutboxMessages();
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    if (window.navigator.onLine) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot drain of offline queue on mount
      syncOutboxMessages();
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [token]);

  const searchUsers = async (q: string) => {
    return apiRequest<ChatSearchUser[]>(
      `/chat/users/search?q=${encodeURIComponent((q || "").trim())}`,
      "GET",
      undefined,
      token,
    );
  };

  const searchDebounceRef = useRef<NodeJS.Timeout | null>(null);

  const searchChatUsers = async (customQuery?: string, showToast: boolean = false) => {
    const q = customQuery !== undefined ? customQuery : (chatListQuery || chatQuery);
    if (!q || !q.trim()) {
      setChatResults([]);
      return;
    }
    try {
      const result = await searchUsers(q);
      const filtered = result.filter((u) => u.id !== currentUser?.id);
      setChatResults(filtered);
      if (showToast) {
        if (filtered.length) notifyInfo(`Found ${filtered.length} user(s)`);
        else notifyWarning("No users found");
      }
    } catch {
      setChatResults([]);
      if (showToast) notifyWarning("Failed to search users");
    }
  };

  const connectUser = async (peer: ChatSearchUser) => {
    try {
      const res = await apiRequest<{ conversation_id: number }>(
        "/chat/conversations/create",
        "POST",
        { peer_id: peer.id },
        token,
      );
      await authedLoadRef.current();
      setSelectedConversation(res.conversation_id);
      setConversationsSidebarOpen(false);
    } catch (e) {
      notifyError(parseError(e));
    }
  };

  const handleSendMessage = async (content: string) => {
    if (!selectedConversation) return;

    // Clear draft from database on send
    db.saveOfflineMeta(`draft_${selectedConversation}`, "").catch(() => {});

    // Create optimistic message
    const tempId = `temp_${Date.now()}`;
    const pendingMsg = {
      id: tempId,
      conversation_id: selectedConversation,
      sender_id: currentUser?.id,
      receiver_id: null,
      content: content,
      message_type: "text",
      created_at: new Date().toISOString(),
      isSending: true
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
        content: content,
        timestamp: pendingMsg.created_at
      }).catch(() => {});

      notifyInfo("Message queued offline");
      return;
    }

    // Optimistic update for online sending
    setMessages((prev) => [...prev, pendingMsg]);

    try {
      socket.send(content);
    } catch (err) {
      console.error("Failed to send message via socket, queuing...", err);
      // Fallback: queue if socket write fails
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
        content: content,
        timestamp: pendingMsg.created_at
      }).catch(() => {});
    }
  };

  const handleSendProductCard = (product: Product) => {
    const payload = {
      type: "product",
      content: `Product Shared: ${product.name}`,
      product_id: product.product_id,
      name: product.name,
      unit_price: product.unit_price,
      sku_code: product.sku_code,
      image_url: product.image_url,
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
          if (JSON.stringify(existing) === JSON.stringify(offers)) {
            return prev;
          }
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
            if (prev[idx].status === qData.status && prev[idx].total_value === qData.total_value) {
              return prev;
            }
            return prev.map((x) => x.id === qId ? qData : x);
          }
          return [qData, ...prev];
        });
      }).catch(() => { });
    });
  }, [messages, token]);

  useEffect(() => {
    // Reset quotation drafts when switching conversation
    setChatQuoteLinesRef.current([]);
    setChatQuoteValidityRef.current("");
    setChatQuoteDiscountRef.current(0);
    setChatQuoteShippingRef.current(0);
  }, [selectedConversation]);

  // WebSocket creation and seen indicator hook
  const [prevChatSessionKey, setPrevChatSessionKey] = useState<string>("");
  const chatSessionKey = `${token || "none"}:${selectedConversation ?? "none"}`;
  if (chatSessionKey !== prevChatSessionKey) {
    setPrevChatSessionKey(chatSessionKey);
    if (!token || !selectedConversation) {
      setMessages([]);
    } else {
      setConversations((prev) =>
        prev.map((c) =>
          c.conversation_id === selectedConversation ? { ...c, unread_count: 0 } : c
        )
      );
    }
  }

  useEffect(() => {
    if (!token || !selectedConversation) {
      return;
    }

    const currentConvId = selectedConversation;
    activeRequestConvId.current = currentConvId;

    // Save last selected conversation key
    db.saveOfflineMeta("lastSelectedConversation", currentConvId).catch(() => {});

    // Call API to mark as read on the server and reload notifications
    apiRequest(
      `/chat/conversations/${currentConvId}/read`,
      "POST",
      undefined,
      token
    )
      .then(() => {
        apiRequest<NotificationItem[]>("/notifications", "GET", undefined, token)
          .then((notifs) => updateNotifications(notifs))
          .catch(() => {});
      })
      .catch(() => {});

    // 1. Immediately apply cached messages if present, otherwise clear state and show loading
    if (messageCache.current[currentConvId]) {
      setMessages(messageCache.current[currentConvId]);
      setChatLoading(false);
    } else {
      setMessages([]);
      setChatLoading(true);
    }

    // 2. Load latest messages from server
    apiRequest<Message[]>(
      `/chat/messages/${currentConvId}`,
      "GET",
      undefined,
      token,
    )
      .then((data) => {
        // Prevent race condition: check if user already switched
        if (activeRequestConvId.current !== currentConvId) return;

        // Cache and update state
        messageCache.current[currentConvId] = data;
        setMessages(data);
        setChatLoading(false);
        db.saveOfflineMessages(data, currentConvId, token).catch(() => {});

        // Reload notifications to clear alerts immediately
        apiRequest<NotificationItem[]>("/notifications", "GET", undefined, token)
          .then((notifs) => updateNotifications(notifs))
          .catch(() => {});
      })
      .catch((e) => {
        if (activeRequestConvId.current !== currentConvId) return;
        setError(parseError(e));
        setChatLoading(false);
      });

    loadConversationQuotations(currentConvId);

    let ws: WebSocket | null = null;
    let reconnectTimeout: NodeJS.Timeout | null = null;

    const connect = () => {
      if (activeRequestConvId.current !== currentConvId) return;

      const wsUrl = apiUrl(`/chat/ws/chat/${currentConvId}?token=${token}`)
        .replace("http://", "ws://")
        .replace("https://", "wss://");

      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        setSocket(ws);
        setError("");
      };

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);

        if (msg.type === "status_initial") {
          setOnlineUsers(msg.online_users || []);
          return;
        }
        if (msg.type === "status") {
          if (msg.status === "online") {
            setOnlineUsers((prev) => Array.from(new Set([...prev, msg.user_id])));
          } else {
            setOnlineUsers((prev) => prev.filter((id) => id !== msg.user_id));
          }
          return;
        }
        if (msg.type === "read_ack") {
          setMessages((prev) =>
            prev.map((m) =>
              m.sender_id === currentUser?.id ? { ...m, status: "read", read_at: msg.read_at || new Date().toISOString() } : m
            )
          );
          return;
        }
        if (msg.type === "delivered_ack") {
          setMessages((prev) =>
            prev.map((m) =>
              m.sender_id === currentUser?.id && m.status === "sent" ? { ...m, status: "delivered" } : m
            )
          );
          return;
        }
        if (msg.type === "delete") {
          setMessages((prev) => prev.filter((m) => m.id !== msg.message_id));
          db.initDb().then((idb) => {
            const tx = idb.transaction("messages", "readwrite");
            tx.objectStore("messages").delete(msg.message_id);
          }).catch(() => {});
          return;
        }
        if (msg.type === "reaction") {
          setMessages((prev) => {
            const next = prev.map((m) => {
              if (m.id === msg.message_id) {
                let parsedPayload = { text: m.content, type: "text", reactions: {} };
                const trimmedContent = m.content ? m.content.trim() : "";
                try {
                  if (trimmedContent.startsWith("{") && trimmedContent.endsWith("}")) {
                    parsedPayload = JSON.parse(trimmedContent);
                  }
                } catch { }
                parsedPayload.reactions = msg.reactions;
                return {
                  ...m,
                  content: JSON.stringify(parsedPayload),
                };
              }
              return m;
            });
            const updatedMsg = next.find((m) => m.id === msg.message_id);
            if (updatedMsg) {
              db.saveOfflineMessages([updatedMsg], currentConvId, token).catch(() => {});
            }
            return next;
          });
          return;
        }

        const isSystemMsg = msg.content === "__typing__" || msg.content === "__stop_typing__" || msg.content?.startsWith("__seen__:") || msg.content?.startsWith("__delete__:");

        setMessages((prev) => {
          const isSelfMsg = msg.sender_id === currentUser?.id;
          let matched = false;

          let next = prev.map((m) => {
            if (isSelfMsg && m.isSending && m.content === msg.content && !matched) {
              matched = true;
              return msg;
            }
            return m;
          });

          if (!matched && !isSystemMsg) {
            next = [...next, msg];
          }

          db.saveOfflineMessages(next, currentConvId, token).catch(() => {});
          return next;
        });

        if (msg.message_type === "quotation_update") {
          authedLoadRef.current();
        }

        if (!isSystemMsg) {
          setConversations((prev) =>
            prev.map((c) => {
              if (c.conversation_id === msg.conversation_id) {
                const isCurrentChatActive = selectedConversation === msg.conversation_id && !document.hidden && activeTabRef.current === "chat";
                return {
                  ...c,
                  last_message_time: msg.created_at || new Date().toISOString(),
                  last_message_content: msg.content || "",
                  last_message_sender_id: msg.sender_id,
                  unread_count: isCurrentChatActive ? 0 : (c.unread_count || 0) + (msg.sender_id !== currentUser?.id ? 1 : 0),
                };
              }
              return c;
            })
          );

          // If the message is received in the active open chat, mark it as read on the backend
          const isCurrentChatActive = selectedConversation === msg.conversation_id && !document.hidden && activeTabRef.current === "chat";
          if (isCurrentChatActive && msg.sender_id !== currentUser?.id) {
            apiRequest(
              `/chat/conversations/${msg.conversation_id}/read`,
              "POST",
              undefined,
              token
            )
              .then(() => {
                apiRequest<NotificationItem[]>("/notifications", "GET", undefined, token)
                  .then((notifs) => updateNotifications(notifs))
                  .catch(() => {});
              })
              .catch(() => {});
          }

          // Trigger real-time data sync for other tabs/state
          authedLoadRef.current().catch(() => {});
        }

        if (!isSystemMsg && msg.sender_id !== currentUser?.id) {
          let textToShow = msg.content;
          const trimmedContent = msg.content ? msg.content.trim() : "";
          try {
            if (trimmedContent.startsWith("{") && trimmedContent.endsWith("}")) {
              const parsed = JSON.parse(trimmedContent);
              textToShow = parsed.content || parsed.text || "Shared product/quotation";
            }
          } catch { }

          if (document.hidden || activeTabRef.current !== "chat" || selectedConversation !== msg.conversation_id) {
            const conv = conversations.find((c) => c.conversation_id === msg.conversation_id);
            const senderName = conv ? (conv.peer_business_name || conv.peer_name || conv.peer_email || "Partner") : "Partner";

            notifyBrowserRef.current("New Chat Message", `New message from ${senderName}: ${textToShow}`);

            triggerNotificationToast({
              id: String(msg.id),
              conversation_id: msg.conversation_id,
              sender_name: senderName,
              sender_avatar: conv?.peer_profile_photo_url,
              message_preview: textToShow,
              timestamp: msg.created_at || new Date().toISOString(),
            });
          }
        }
      };

      ws.onerror = () => {
        setError("Chat socket connection failed");
        if (ws) ws.close();
      };

      ws.onclose = () => {
        setSocket(null);
        reconnectTimeout = setTimeout(() => {
          connect();
        }, 3000);
      };
    };

    connect();

    return () => {
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
      setSocket(null);
    };
  }, [selectedConversation, token, currentUser?.id]);

  useEffect(() => {
    if (selectedConversation && messages.length > 0) {
      messageCache.current[selectedConversation] = messages;
    }
  }, [messages, selectedConversation]);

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
    preloadMessages,
    syncOutboxMessages,
    searchUsers,
    searchChatUsers,
    connectUser,
    handleSendMessage,
    handleSendProductCard,
    handleDeleteMessageLocal,
    loadConversationQuotations,
  };
}