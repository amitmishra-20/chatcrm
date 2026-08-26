import { useCallback, useMemo } from "react";
import { apiRequest } from "@/lib/api";
import { notifyError, notifySuccess } from "@/lib/helpers";
import type { MainTab, NotificationItem } from "@/types";
import type { ToastNotificationItem } from "@/components/features/shell/InAppNotificationToast";
import {
  useNotificationStore,
  handleCloseToast,
  triggerNotificationToastInStore,
  updateNotificationsInStore,
} from "@/stores/notificationStore";

type UseNotificationToastsOptions = {
  token: string;
  activeTabRef: React.MutableRefObject<MainTab>;
  selectedConversationRef: React.MutableRefObject<number | null>;
  reload: () => Promise<void> | void;
};

// Thin adapter: state + dedupe live in notificationStore; this hook only binds
// the ref values (current conversation, active tab) at call time.
export function useNotificationToasts({
  token,
  activeTabRef,
  selectedConversationRef,
  reload,
}: UseNotificationToastsOptions) {
  const notifications = useNotificationStore((s) => s.notifications);
  const activeToast = useNotificationStore((s) => s.activeToast);
  const setNotifications = useNotificationStore((s) => s.setNotifications);
  const setActiveToast = useNotificationStore((s) => s.setActiveToast);

  const triggerNotificationToast = useCallback(
    (item: ToastNotificationItem) =>
      triggerNotificationToastInStore(item, selectedConversationRef.current, activeTabRef.current),
    [activeTabRef, selectedConversationRef],
  );

  const updateNotifications = useCallback(
    (latest: NotificationItem[]) =>
      updateNotificationsInStore(latest, selectedConversationRef.current, activeTabRef.current),
    [activeTabRef, selectedConversationRef],
  );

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
