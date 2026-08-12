import { useCallback, useMemo, useRef, useState } from "react";
import { apiRequest } from "@/lib/api";
import { notifyError, notifySuccess } from "@/lib/helpers";
import type { MainTab, NotificationItem } from "@/types";
import type { ToastNotificationItem } from "@/components/features/shell/InAppNotificationToast";

type UseNotificationToastsOptions = {
  token: string;
  activeTabRef: React.MutableRefObject<MainTab>;
  selectedConversationRef: React.MutableRefObject<number | null>;
  reload: () => Promise<void> | void;
};

export function useNotificationToasts({
  token,
  activeTabRef,
  selectedConversationRef,
  reload,
}: UseNotificationToastsOptions) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [activeToast, setActiveToast] = useState<ToastNotificationItem | null>(null);

  const notifiedIdsRef = useRef<Set<number>>(new Set());
  const dismissedToastIdsRef = useRef<Set<string>>(new Set());
  const shownToastKeysRef = useRef<Set<string>>(new Set());

  const handleCloseToast = useCallback(() => {
    setActiveToast((prev) => {
      if (prev) {
        dismissedToastIdsRef.current.add(String(prev.id));
        const key = `${prev.conversation_id}_${prev.id}_${prev.message_preview}`;
        shownToastKeysRef.current.add(key);
      }
      return null;
    });
  }, []);

  const triggerNotificationToast = useCallback((item: ToastNotificationItem) => {
    const toastId = String(item.id);
    const toastKey = `${item.conversation_id}_${item.id}_${item.message_preview}`;
    const currentConvId = selectedConversationRef.current;

    if (
      currentConvId &&
      Number(item.conversation_id) === Number(currentConvId) &&
      activeTabRef.current === "chat" &&
      !document.hidden
    ) {
      return;
    }

    if (
      dismissedToastIdsRef.current.has(toastId) ||
      shownToastKeysRef.current.has(toastKey)
    ) {
      return;
    }

    shownToastKeysRef.current.add(toastKey);
    setActiveToast(item);
  }, [activeTabRef, selectedConversationRef]);

  const updateNotifications = useCallback((latest: NotificationItem[]) => {
    if (notifiedIdsRef.current.size > 0) {
      latest.forEach((n) => {
        if (!notifiedIdsRef.current.has(n.id)) {
          const isCurrentRoom =
            selectedConversationRef.current &&
            n.conversation_id &&
            Number(n.conversation_id) === Number(selectedConversationRef.current);
          if (!n.is_read && !isCurrentRoom) {
            triggerNotificationToast({
              id: String(n.id),
              conversation_id: n.conversation_id || 0,
              sender_name: n.title || "New Notification",
              message_preview: n.message || "You have a new update.",
              timestamp: n.created_at || new Date().toISOString(),
            });
          }
        }
      });
    }
    const newSet = new Set<number>();
    latest.forEach((n) => newSet.add(n.id));
    notifiedIdsRef.current = newSet;
    setNotifications(latest);
  }, [triggerNotificationToast, selectedConversationRef]);

  const unreadNotificationCount = useMemo(
    () => notifications.filter((notification) => !notification.is_read).length,
    [notifications],
  );

  const markAllNotificationsAsRead = async () => {
    try {
      await apiRequest("/notifications/read-all", "PATCH", undefined, token);
      notifySuccess("All notifications marked as read");
      await reload();
    } catch (e) {
      notifyError(e instanceof Error ? e.message : "Failed to mark notifications as read");
    }
  };

  const clearAllNotifications = async () => {
    try {
      await apiRequest("/notifications/clear-all", "DELETE", undefined, token);
      notifySuccess("All notifications cleared");
      await reload();
    } catch (e) {
      notifyError(e instanceof Error ? e.message : "Failed to clear notifications");
    }
  };

  return {
    notifications,
    setNotifications,
    activeToast,
    setActiveToast,
    handleCloseToast,
    triggerNotificationToast,
    updateNotifications,
    unreadNotificationCount,
    markAllNotificationsAsRead,
    clearAllNotifications,
  };
}