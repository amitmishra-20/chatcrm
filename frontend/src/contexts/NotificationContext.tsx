"use client";

import { createContext, useContext, type Dispatch, type SetStateAction } from "react";
import type { NotificationItem } from "@/types";
import type { ToastNotificationItem } from "@/components/features/shell/InAppNotificationToast";

export interface NotificationContextValue {
  notifications: NotificationItem[];
  unreadNotificationCount: number;
  markAllNotificationsAsRead: () => void;
  clearAllNotifications: () => void;
  activeToast: ToastNotificationItem | null;
  setActiveToast: Dispatch<SetStateAction<ToastNotificationItem | null>>;
  handleCloseToast: () => void;
  triggerNotificationToast: (item: ToastNotificationItem) => void;
  updateNotifications: (notifications: NotificationItem[]) => void;
}

export const NotificationContext = createContext<NotificationContextValue | null>(null);

export function useNotificationContext(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error("useNotificationContext must be used within NotificationProvider");
  return ctx;
}
