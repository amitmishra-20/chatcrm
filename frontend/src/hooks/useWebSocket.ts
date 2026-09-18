import { useEffect, useRef, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import { apiRequest, apiUrl } from "@/lib/api";
import { parseError, isChatHeartbeatContent } from "@/lib/helpers";
import * as db from "@/utils/db";
import type { Conversation, MainTab, Message, NotificationItem } from "@/types";
import type { ToastNotificationItem } from "@/components/features/shell/InAppNotificationToast";

export interface UseWebSocketOptions {
  token: string;
  currentUser: { id?: number } | null;
  selectedConversation: number | null;
  activeTabRef: MutableRefObject<MainTab>;
  setError: Dispatch<SetStateAction<string>>;
  authedLoadRef: MutableRefObject<() => Promise<void>>;
  triggerNotificationToast: (item: ToastNotificationItem) => void;
  updateNotifications: (notifications: NotificationItem[]) => void;
  notifyBrowserRef: MutableRefObject<(title: string, body: string) => void>;
  conversations: Conversation[];
  setConversations: Dispatch<SetStateAction<Conversation[]>>;
  setMessages: Dispatch<SetStateAction<Message[]>>;
  setSocket: Dispatch<SetStateAction<WebSocket | null>>;
  setOnlineUsers: Dispatch<SetStateAction<number[]>>;
  setChatLoading: Dispatch<SetStateAction<boolean>>;
  messageCache: MutableRefObject<Record<number, Message[]>>;
}

export function useWebSocket(options: UseWebSocketOptions) {
  const {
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
  } = options;

  const activeRequestConvId = useRef<number | null>(null);
  const reconnectDelay = useRef<number>(1000);

  // Session key change → clear messages or mark unread.
  // ponytail: effect, not the render-phase prev-key pattern — these setters
  // now write the external chatStore, and store writes during render warn.
  const chatSessionKey = `${token || "none"}:${selectedConversation ?? "none"}`;
  useEffect(() => {
    if (!token || !selectedConversation) {
      setMessages([]);
    } else {
      setConversations((prev) =>
        prev.map((c) =>
          c.conversation_id === selectedConversation ? { ...c, unread_count: 0 } : c
        )
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatSessionKey]);

  // WebSocket connection + message loading
  useEffect(() => {
    if (!token || !selectedConversation) return;

    const currentConvId = selectedConversation;
    activeRequestConvId.current = currentConvId;

    db.saveOfflineMeta("lastSelectedConversation", currentConvId).catch(() => {});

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

    if (messageCache.current[currentConvId]) {
      setMessages(messageCache.current[currentConvId]);
      setChatLoading(false);
    } else {
      setMessages([]);
      setChatLoading(true);
    }

    apiRequest<Message[]>(
      `/chat/messages/${currentConvId}`,
      "GET",
      undefined,
      token,
    )
      .then((data) => {
        if (activeRequestConvId.current !== currentConvId) return;
        const clean = Array.isArray(data) ? data.filter((m) => !isChatHeartbeatContent(m.content)) : [];
        messageCache.current[currentConvId] = clean;
        setMessages(clean);
        setChatLoading(false);
        db.saveOfflineMessages(clean, currentConvId, token).catch(() => {});
        apiRequest<NotificationItem[]>("/notifications", "GET", undefined, token)
          .then((notifs) => updateNotifications(notifs))
          .catch(() => {});
      })
      .catch((e) => {
        if (activeRequestConvId.current !== currentConvId) return;
        setError(parseError(e));
        setChatLoading(false);
      });

    let ws: WebSocket | null = null;
    let reconnectTimeout: NodeJS.Timeout | null = null;
    let connectTimeout: NodeJS.Timeout | null = null;
    let heartbeatInterval: NodeJS.Timeout | null = null;
    let pongTimeout: NodeJS.Timeout | null = null;

    const connect = () => {
      if (activeRequestConvId.current !== currentConvId) return;

      const wsUrl = apiUrl(`/chat/ws/chat/${currentConvId}?token=${token}`)
        .replace("http://", "ws://")
        .replace("https://", "wss://");

      ws = new WebSocket(wsUrl);

      // ponytail: single 10s window guard, no state machine. If the handshake
      // is still pending we just close(); onclose schedules the normal backoff
      // reconnect, so a hung server can't leave us in CONNECTING forever.
      connectTimeout = setTimeout(() => {
        if (ws && ws.readyState === WebSocket.CONNECTING) ws.close();
      }, 10000);

      ws.onopen = () => {
        if (connectTimeout) { clearTimeout(connectTimeout); connectTimeout = null; }
        reconnectDelay.current = 1000;
        setSocket(ws);
        setError("");

        heartbeatInterval = setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send("__stop_typing__");
            pongTimeout = setTimeout(() => {
              if (ws && ws.readyState === WebSocket.OPEN) ws.close();
            }, 10000);
          }
        }, 30000);
      };

      const markMyMessagesRead = () =>
        setMessages((prev) =>
          prev.map((m) =>
            m.sender_id === currentUser?.id && m.status !== "read"
              ? { ...m, status: "read", read_at: new Date().toISOString() }
              : m
          )
        );

      ws.onmessage = (event) => {
        let msg: any;
        try {
          msg = JSON.parse(event.data);
        } catch {
          // ponytail: read receipt arrives as a raw frame (__seen__:id or seen:id depending on relay)
          if (typeof event.data === "string" && /^_{0,2}seen/.test(event.data)) {
            markMyMessagesRead();
          }
          return;
        }

        if (msg.type === "pong" || msg.content === "__typing__" || msg.content === "__stop_typing__") {
          if (pongTimeout) { clearTimeout(pongTimeout); pongTimeout = null; }
          return;
        }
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
        // ponytail: peer signals read via raw seen/__seen__ content (not typed JSON) — flip our ticks now
        if (/^_{0,2}seen/.test(msg.content ?? "")) {
          markMyMessagesRead();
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
                return { ...m, content: JSON.stringify(parsedPayload) };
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

        if (isChatHeartbeatContent(msg.content)) {
          return;
        }

        const isSystemMsg = msg.content === "__typing__" || msg.content === "__stop_typing__" || msg.content?.startsWith("__seen__:") || msg.content?.startsWith("__delete__:");

        const extractQuotationId = (item: any): number | null => {
          if (!item) return null;
          if (item.quotation_id) return Number(item.quotation_id);
          if (item.parsed?.quotation_id) return Number(item.parsed.quotation_id);
          if (typeof item.content === "string") {
            const trimmed = item.content.trim();
            if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
              try {
                const p = JSON.parse(trimmed);
                if (p.quotation_id) return Number(p.quotation_id);
              } catch {}
            }
          }
          return null;
        };

        const incomingQId =
          msg.message_type === "quotation" || msg.message_type === "quotation_update"
            ? extractQuotationId(msg)
            : null;

        setMessages((prev) => {
          const isSelfMsg = msg.sender_id === currentUser?.id;
          let matched = false;
          let next = prev.map((m) => {
            if (isSelfMsg && m.isSending && m.content === msg.content && !matched) {
              matched = true;
              return { ...m, ...msg, isSending: false };
            }
            if (m.id === msg.id && !matched) {
              matched = true;
              return { ...m, ...msg, isSending: false };
            }
            if (incomingQId && !matched) {
              const mQId = extractQuotationId(m);
              if (mQId === incomingQId) {
                matched = true;
                return { ...m, ...msg, id: m.id || msg.id, isSending: false };
              }
            }
            return m;
          });
          if (!matched && !isSystemMsg) {
            next = [...next, msg];
          }
          db.saveOfflineMessages(next, currentConvId, token).catch(() => {});
          return next;
        });

        if (msg.message_type === "quotation_update" || msg.message_type === "quotation") {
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
          // ponytail: no authedLoad on incoming chat messages anymore — that
          // invalidated every query (≈13 requests) per message. The store is
          // already updated here; quotation_updates (line above) are the only
          // case that still needs a server reconcile, and they're rare.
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

          const conv = conversations.find((c) => c.conversation_id === msg.conversation_id);
          const senderName = conv ? (conv.peer_business_name || conv.peer_name || conv.peer_email || "Partner") : "Partner";

          const isChatCrmOnScreen =
            typeof document !== "undefined" &&
            !document.hidden &&
            (typeof document.hasFocus === "function" ? document.hasFocus() : true);

          const isChatTab = activeTabRef.current === "chat";
          const isCurrentRoom =
            selectedConversation !== null &&
            Number(selectedConversation) === Number(msg.conversation_id);

          if (isChatTab) {
            // When in the chat page, notification should ONLY come to the screen if we don't have ChatCRM on screen
            if (!isChatCrmOnScreen) {
              notifyBrowserRef.current("New Chat Message", `New message from ${senderName}: ${textToShow}`);
            }
            // In-app toast is only shown for background conversations, not the active room
            if (!isCurrentRoom) {
              triggerNotificationToast({
                id: String(msg.id),
                conversation_id: msg.conversation_id,
                sender_name: senderName,
                sender_avatar: conv?.peer_profile_photo_url,
                message_preview: textToShow,
                timestamp: msg.created_at || new Date().toISOString(),
              });
            }
          } else {
            // When not in the chat page (e.g. quotations, orders, dashboard):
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
        if (heartbeatInterval) clearInterval(heartbeatInterval);
        if (pongTimeout) clearTimeout(pongTimeout);
        setSocket(null);
        reconnectTimeout = setTimeout(() => {
          connect();
        }, reconnectDelay.current);
        reconnectDelay.current = Math.min(reconnectDelay.current * 2, 30000);
      };
    };

    connect();

    return () => {
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (connectTimeout) clearTimeout(connectTimeout);
      if (heartbeatInterval) clearInterval(heartbeatInterval);
      if (pongTimeout) clearTimeout(pongTimeout);
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
      setSocket(null);
      reconnectDelay.current = 1000;
    };
  }, [selectedConversation, token, currentUser?.id]);

  return { activeRequestConvId };
}
