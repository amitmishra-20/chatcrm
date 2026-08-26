"use client";

import { create } from "zustand";
import type { NotificationItem } from "@/types";
import type { ToastNotificationItem } from "@/components/features/shell/InAppNotificationToast";

interface NotificationStoreState {
  notifications: NotificationItem[];
  activeToast: ToastNotificationItem | null;
  setNotifications: (latest: NotificationItem[]) => void;
  setActiveToast: (t: ToastNotificationItem | null) => void;
}

export const useNotificationStore = create<NotificationStoreState>()((set) => ({
  notifications: [],
  activeToast: null,
  setNotifications: (latest) => set({ notifications: latest }),
  setActiveToast: (t) => set({ activeToast: t }),
}));

// Module-level dedupe sets (never rendered, so they live outside store state).
const notifiedIds = new Set<number>();
const dismissedToastIds = new Set<string>();
const shownToastKeys = new Set<string>();

export function handleCloseToast() {
  const prev = useNotificationStore.getState().activeToast;
  if (prev) {
    dismissedToastIds.add(String(prev.id));
    shownToastKeys.add(`${prev.conversation_id}_${prev.id}_${prev.message_preview}`);
  }
  useNotificationStore.setState({ activeToast: null });
}

export function triggerNotificationToastInStore(
  item: ToastNotificationItem,
  currentConvId: number | null,
  activeTab: string,
) {
  const toastId = String(item.id);
  const toastKey = `${item.conversation_id}_${item.id}_${item.message_preview}`;

  if (
    currentConvId &&
    Number(item.conversation_id) === Number(currentConvId) &&
    activeTab === "chat" &&
    !document.hidden
  ) {
    return;
  }

  if (dismissedToastIds.has(toastId) || shownToastKeys.has(toastKey)) {
    return;
  }

  shownToastKeys.add(toastKey);
  useNotificationStore.setState({ activeToast: item });
}

export function updateNotificationsInStore(
  latest: NotificationItem[],
  currentConvId: number | null,
  activeTab: string,
) {
  if (notifiedIds.size > 0) {
    latest.forEach((n) => {
      if (!notifiedIds.has(n.id)) {
        const isCurrentRoom =
          currentConvId && n.conversation_id && Number(n.conversation_id) === Number(currentConvId);
        if (!n.is_read && !isCurrentRoom) {
          triggerNotificationToastInStore(
            {
              id: String(n.id),
              conversation_id: n.conversation_id || 0,
              sender_name: n.title || "New Notification",
              message_preview: n.message || "You have a new update.",
              timestamp: n.created_at || new Date().toISOString(),
            },
            currentConvId,
            activeTab,
          );
        }
      }
    });
  }
  notifiedIds.clear();
  latest.forEach((n) => notifiedIds.add(n.id));
  useNotificationStore.setState({ notifications: latest });
}

export function __resetNotificationStoreForTest() {
  notifiedIds.clear();
  dismissedToastIds.clear();
  shownToastKeys.clear();
  useNotificationStore.setState({ notifications: [], activeToast: null });
}
