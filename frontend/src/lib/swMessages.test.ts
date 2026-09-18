import { describe, it, expect, vi } from "vitest";
import { handleServiceWorkerMessage } from "./swMessages";

describe("handleServiceWorkerMessage", () => {
  it("pushes a toast on PUSH_NOTIFICATION_RECEIVED", () => {
    const triggerNotificationToast = vi.fn();
    const fakeMessage =
      '{"type":"PUSH_NOTIFICATION_RECEIVED","payload":{"title":"Acme","body":"New message","icon":"/i.png","timestamp":"2026-01-01","data":{"conversation_id":7,"message_id":42,"unread_count":2,"sender_name":"Bob"}}}';
    handleServiceWorkerMessage(
      new MessageEvent("message", { data: JSON.parse(fakeMessage) }),
      {
        triggerNotificationToast,
        setSelectedConversation: vi.fn(),
        onNavigateConversation: vi.fn(),
      },
    );
    expect(triggerNotificationToast).toHaveBeenCalledWith({
      id: "42",
      conversation_id: 7,
      sender_name: "Acme",
      sender_avatar: "/i.png",
      message_preview: "New message",
      timestamp: "2026-01-01",
      unread_count: 2,
    });
  });

  it("navigates to the chat on NAVIGATE_CONVERSATION", () => {
    const setSelectedConversation = vi.fn();
    const onNavigateConversation = vi.fn();
    handleServiceWorkerMessage(
      new MessageEvent("message", {
        data: { type: "NAVIGATE_CONVERSATION", conversation_id: 3 },
      }),
      { triggerNotificationToast: vi.fn(), setSelectedConversation, onNavigateConversation },
    );
    expect(setSelectedConversation).toHaveBeenCalledWith(3);
    expect(onNavigateConversation).toHaveBeenCalled();
  });

  it("ignores unknown message types", () => {
    const handlers = {
      triggerNotificationToast: vi.fn(),
      setSelectedConversation: vi.fn(),
      onNavigateConversation: vi.fn(),
    };
    handleServiceWorkerMessage(
      new MessageEvent("message", { data: { type: "BOGUS" } }),
      handlers,
    );
    expect(handlers.triggerNotificationToast).not.toHaveBeenCalled();
    expect(handlers.setSelectedConversation).not.toHaveBeenCalled();
  });
});