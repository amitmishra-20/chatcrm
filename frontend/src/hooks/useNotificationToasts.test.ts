import { describe, it, expect, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { useNotificationToasts } from "./useNotificationToasts";
import { toast } from "sonner";
import type { MainTab, NotificationItem } from "@/types";
import { server } from "@/test/mocks/server";

const TOKEN = "tok";

function notifOpts(over: Partial<Parameters<typeof useNotificationToasts>[0]> = {}) {
  const activeTabRef = { current: "dashboard" as MainTab };
  const selectedConversationRef = { current: null as number | null };
  return {
    token: TOKEN,
    activeTabRef,
    selectedConversationRef,
    reload: vi.fn(),
    ...over,
  } as Parameters<typeof useNotificationToasts>[0];
}

function notif(id: number, over: Partial<NotificationItem> = {}): NotificationItem {
  return {
    id,
    title: `Title ${id}`,
    message: `Message ${id}`,
    conversation_id: 0,
    is_read: false,
    created_at: new Date().toISOString(),
    ...over,
  } as NotificationItem;
}

async function mountN(over?: Partial<Parameters<typeof useNotificationToasts>[0]>) {
  const opts = notifOpts(over);
  const utils = renderHook(() => useNotificationToasts(opts));
  await act(async () => {});
  return { utils, opts };
}

describe("N1 first snapshot never toasts", () => {
  it("seeds notified ids silently and counts unread", async () => {
    const { utils } = await mountN();

    await act(async () => {
      utils.result.current.updateNotifications([notif(1), notif(2, { is_read: true })]);
    });

    expect(utils.result.current.notifications).toHaveLength(2);
    expect(utils.result.current.unreadNotificationCount).toBe(1);
    expect(utils.result.current.activeToast).toBeNull();
  });
});

describe("N2 subsequent unread items trigger a toast", () => {
  it("toasts only new unread items from later polls", async () => {
    const { utils } = await mountN();
    await act(async () => {
      utils.result.current.updateNotifications([notif(1)]);
    });

    await act(async () => {
      utils.result.current.updateNotifications([
        notif(1),
        notif(2),
        notif(3, { is_read: true }),
      ]);
    });

    expect(utils.result.current.activeToast).toMatchObject({
      id: "2",
      sender_name: "Title 2",
      message_preview: "Message 2",
      conversation_id: 0,
    });
  });

  it("does not re-toast an item already seen", async () => {
    const { utils } = await mountN();
    await act(async () => {
      utils.result.current.updateNotifications([notif(1)]);
    });
    await act(async () => {
      utils.result.current.updateNotifications([notif(1), notif(2)]);
    });
    const firstToast = utils.result.current.activeToast;
    expect(firstToast).toMatchObject({ id: "2" });

    // Same poll data again -> no new toast churn (id already in notified set)
    await act(async () => {
      utils.result.current.updateNotifications([notif(1), notif(2)]);
    });
    expect(utils.result.current.activeToast).toEqual(firstToast);
  });
});

describe("N3 current-room + visible suppression", () => {
  it("skips toast when notification belongs to the open chat on the chat tab", async () => {
    const { utils, opts } = await mountN({
      activeTabRef: { current: "chat" as MainTab },
      selectedConversationRef: { current: 55 },
    });
    await act(async () => {
      utils.result.current.updateNotifications([notif(1)]);
    });
    await act(async () => {
      utils.result.current.updateNotifications([
        notif(1),
        notif(2, { conversation_id: 55 }),
        notif(3, { conversation_id: 99 }),
      ]);
    });

    // conv 55 suppressed (current room), conv 99 shown
    expect(opts.activeTabRef.current).toBe("chat");
    expect(utils.result.current.activeToast).toMatchObject({ id: "3" });
  });
});

describe("N4 dismissal dedupes forever", () => {
  it("close stores id+key; later poll of same item does not resurrect the toast", async () => {
    const { utils } = await mountN();
    await act(async () => {
      utils.result.current.updateNotifications([notif(1)]);
    });
    await act(async () => {
      utils.result.current.updateNotifications([notif(1), notif(2)]);
    });
    expect(utils.result.current.activeToast).toMatchObject({ id: "2" });

    await act(async () => {
      utils.result.current.handleCloseToast();
    });
    expect(utils.result.current.activeToast).toBeNull();

    await act(async () => {
      utils.result.current.updateNotifications([notif(1), notif(3)]);
    });
    // item 3 is a genuinely new unread -> shows its own toast
    expect(utils.result.current.activeToast).toMatchObject({ id: "3" });

    // dismissed item 2 reappears in a later poll -> stays dismissed, does not replace current toast
    await act(async () => {
      utils.result.current.updateNotifications([notif(3), notif(2)]);
    });
    expect(utils.result.current.activeToast).toMatchObject({ id: "3" });
  });

  it("manual trigger respects dismissed ids too", async () => {
    const { utils } = await mountN();
    await act(async () => {
      utils.result.current.triggerNotificationToast({
        id: "42",
        conversation_id: 1,
        sender_name: "S",
        message_preview: "P",
        timestamp: "t",
      });
    });
    expect(utils.result.current.activeToast).toMatchObject({ id: "42" });
    await act(async () => {
      utils.result.current.handleCloseToast();
    });
    await act(async () => {
      utils.result.current.triggerNotificationToast({
        id: "42",
        conversation_id: 1,
        sender_name: "S",
        message_preview: "P",
        timestamp: "t",
      });
    });
    expect(utils.result.current.activeToast).toBeNull();
  });
});

describe("N5 mark-all-read + clear-all actions", () => {
  it.each([
    [
      "markAllNotificationsAsRead",
      "/notifications/read-all",
      "PATCH",
      "All notifications marked as read",
    ] as const,
    ["clearAllNotifications", "/notifications/clear-all", "DELETE", "All notifications cleared"] as const,
  ])("%s calls %s then reloads", async (fnName, endpoint, method, msg) => {
    let hit = "";
    server.use(
      http.get("*/auth/me", () => HttpResponse.json({ id: 1, role: "business", email: "e@x.com" })),
      http.get("*/profile/me", () => HttpResponse.json({})),
      http.get("*/quotations/", () => HttpResponse.json([])),
      http.get("*/orders/", () => HttpResponse.json([])),
      http.get("*/invoices/", () => HttpResponse.json([])),
      http.get("*/notifications/", () => HttpResponse.json([])),
      http.get("*/chat/conversations", () => HttpResponse.json([])),
      http.get("*/products/", () => HttpResponse.json([])),
      http.get("*/dashboard/business", () => HttpResponse.json({})),
      http.get("*/orders/status-options", () => HttpResponse.json({ statuses: [] })),
      http.get("*/dashboard/due-reminders", () => HttpResponse.json([])),
      http.patch(`*${endpoint}`, async ({ request }) => {
        hit = `${request.method} ${new URL(request.url).pathname}`;
        return HttpResponse.json({ ok: true });
      })
    );
    if (method === "DELETE") {
      server.use(
        http.delete(`*${endpoint}`, async ({ request }) => {
          hit = `${request.method} ${new URL(request.url).pathname}`;
          return HttpResponse.json({ ok: true });
        })
      );
    }
    const reload = vi.fn();
    const { utils } = await mountN({ reload });

    await act(async () => {
      await utils.result.current[fnName]();
    });

    expect(hit).toContain(endpoint.split("/").pop()!);
    expect(toast.success).toHaveBeenCalledWith(msg, expect.any(Object));
    expect(reload).toHaveBeenCalled();
  });

  it("reports failures via error toast without reloading", async () => {
    server.use(http.patch("*/notifications/read-all", () => HttpResponse.error()));
    const reload = vi.fn();
    const { utils } = await mountN({ reload });

    await act(async () => {
      await utils.result.current.markAllNotificationsAsRead();
    });

    expect(toast.error).toHaveBeenCalledWith(expect.anything(), expect.any(Object));
    expect(reload).not.toHaveBeenCalled();
  });
});
