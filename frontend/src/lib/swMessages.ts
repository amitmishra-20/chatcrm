import type { ToastNotificationItem } from "@/components/features/shell/InAppNotificationToast";

export interface ServiceWorkerMessageHandlers {
  triggerNotificationToast: (item: ToastNotificationItem) => void;
  setSelectedConversation: (id: number) => void;
  onNavigateConversation: () => void;
}

export function handleServiceWorkerMessage(
  event: MessageEvent,
  handlers: ServiceWorkerMessageHandlers,
) {
  if (event.data?.type === "PUSH_NOTIFICATION_RECEIVED") {
    const payload = event.data.payload;
    if (payload && payload.data) {
      const convId = Number(payload.data.conversation_id || 0);
      const notifId = String(
        payload.data.message_id ||
          payload.data.notification_id ||
          `sw_${convId}_${payload.body}`,
      );
      handlers.triggerNotificationToast({
        id: notifId,
        conversation_id: convId,
        sender_name: payload.title || payload.data.sender_name || "New Message",
        sender_avatar: payload.icon || payload.data.sender_avatar,
        message_preview: payload.body || "New message received",
        timestamp: payload.timestamp || new Date().toISOString(),
        unread_count: payload.data.unread_count,
      });
    }
  } else if (event.data?.type === "NAVIGATE_CONVERSATION") {
    const convId = Number(event.data.conversation_id);
    if (convId) {
      handlers.setSelectedConversation(convId);
      handlers.onNavigateConversation();
    }
  }
}