import { describe, it, expect, beforeEach } from "vitest";
import {
  useNotificationStore,
  handleCloseToast,
  triggerNotificationToastInStore,
  updateNotificationsInStore,
  __resetNotificationStoreForTest,
} from "./notificationStore";
import type { ToastNotificationItem } from "@/components/features/shell/InAppNotificationToast";
import type { NotificationItem } from "@/types";

const toastItem = (over: Partial<ToastNotificationItem> = {}): ToastNotificationItem => ({
  id: "1",
  conversation_id: 7,
  sender_name: "Sam",
  message_preview: "hi there",
  timestamp: "2026-01-02T08:00:00Z",
  ...over,
});

const notif = (over: Partial<NotificationItem> = {}): NotificationItem => ({
  id: 1,
  title: "T",
  message: "M",
  is_read: false,
  created_at: "2026-01-02T08:00:00Z",
  conversation_id: 7,
  ...over,
});

beforeEach(() => {
  __resetNotificationStoreForTest();
  Object.defineProperty(document, "hidden", { value: false, configurable: true });
});

describe("triggerNotificationToastInStore", () => {
  it("sets the active toast for a new message when chat is not open", () => {
    triggerNotificationToastInStore(toastItem(), null, "orders");
    expect(useNotificationStore.getState().activeToast?.id).toBe("1");
  });

  it("suppresses the toast for the currently open chat room", () => {
    triggerNotificationToastInStore(toastItem(), 7, "chat");
    expect(useNotificationStore.getState().activeToast).toBeNull();
  });

  it("does not re-show the same-toast key twice", () => {
    triggerNotificationToastInStore(toastItem(), null, "orders");
    triggerNotificationToastInStore(toastItem(), null, "orders");
    expect(useNotificationStore.getState().activeToast?.id).toBe("1");
  });

  it("does not re-show a dismiss-flagged toast", () => {
    triggerNotificationToastInStore(toastItem(), null, "orders");
    handleCloseToast();
    expect(useNotificationStore.getState().activeToast).toBeNull();
    triggerNotificationToastInStore(toastItem(), null, "orders");
    expect(useNotificationStore.getState().activeToast).toBeNull();
  });
});

describe("handleCloseToast", () => {
  it("clears the active toast", () => {
    useNotificationStore.setState({ activeToast: toastItem() });
    handleCloseToast();
    expect(useNotificationStore.getState().activeToast).toBeNull();
  });
});

describe("updateNotificationsInStore", () => {
  it("seeds the seen-set on first call without toasting", () => {
    updateNotificationsInStore([notif()], null, "orders");
    expect(useNotificationStore.getState().activeToast).toBeNull();
    expect(useNotificationStore.getState().notifications).toHaveLength(1);
  });

  it("toasts brand-new unread notifications on subsequent calls", () => {
    updateNotificationsInStore([notif()], null, "orders");
    updateNotificationsInStore(
      [
        notif(),
        notif({ id: 2, title: "New", message: "N", conversation_id: 8 }),
      ],
      null,
      "orders",
    );
    expect(useNotificationStore.getState().activeToast?.id).toBe("2");
  });

  it("does not toast unread items belonging to the open room", () => {
    updateNotificationsInStore([notif()], null, "orders");
    updateNotificationsInStore([notif()], 7, "chat");
    expect(useNotificationStore.getState().activeToast).toBeNull();
  });

  it("ignores already-read notifications", () => {
    updateNotificationsInStore([notif({ conversation_id: 8, is_read: true })], null, "orders");
    updateNotificationsInStore([notif({ conversation_id: 8, is_read: true })], null, "orders");
    expect(useNotificationStore.getState().activeToast).toBeNull();
  });

  it("replaces the notifications slice and resets the seen-set each call", () => {
    updateNotificationsInStore([notif()], null, "orders");
    updateNotificationsInStore([notif({ id: 3, title: "X", message: "Y", conversation_id: 9 })], null, "orders");
    expect(useNotificationStore.getState().notifications.map((n) => n.id)).toEqual([3]);
  });
});